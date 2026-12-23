import { getDocument, GlobalWorkerOptions } from "/pdfjs/pdf.mjs";

GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.mjs";

const SUMMARY_PAGES_FROM_END = 4;
const EMPTY_PAGE_INK = 0.005;
const STATES = { fill: "to fill", check: "to check", done: "verified" };
const $ = (id) => document.getElementById(id);
const rupeeText = (rupees) => `₹${rupees.toLocaleString("en-IN")}`;

let queue = [];
let current = null;
let version = "";
let pdf = null;
let pdfTask = null;
let pageNumber = 1;
let zoom = 1;
let turn = 0;
let drawing = null;
let dirty = false;

const say = (text, bad = false) => {
  $("message").textContent = text;
  $("message").classList.toggle("bad", bad);
};

const api = async (url, body) => {
  const response = await fetch(
    url,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (response.ok) return response.json();
  const text = await response.text();
  let message = text;
  try {
    message = JSON.parse(text).error ?? text;
  } catch {}
  throw new Error(message || `the desk answered ${response.status}`);
};

const draw = async () => {
  if (pdf === null) return;
  drawing?.cancel();
  const shown = pageNumber;
  const page = await pdf.getPage(shown);
  if (shown !== pageNumber) return;
  const rotation = (page.rotate + turn) % 360;
  const natural = page.getViewport({ scale: 1, rotation });
  const fit = ($("paper").clientWidth - 40) / natural.width;
  const viewport = page.getViewport({ scale: fit * zoom * devicePixelRatio, rotation });
  const canvas = $("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  canvas.style.width = `${viewport.width / devicePixelRatio}px`;
  const task = page.render({ canvas, viewport });
  drawing = task;
  await task.promise.catch((error) => {
    if (error?.name !== "RenderingCancelledException") throw error;
  });
};

const goTo = (number) => {
  if (pdf === null || !Number.isInteger(number)) return;
  pageNumber = Math.min(Math.max(number, 1), pdf.numPages);
  $("page").value = String(pageNumber);
  $("paper").scrollTop = 0;
  return draw();
};

const inkShare = () => {
  const { width, height } = $("canvas");
  const { data } = $("canvas").getContext("2d").getImageData(0, 0, width, height);
  let dark = 0;
  for (let i = 0; i < data.length; i += 404) if (data[i] < 140) dark += 1;
  return dark / (data.length / 404);
};

const goToSummary = async () => {
  const opened = pdf;
  if (opened === null) return;
  const target = Math.max(opened.numPages - SUMMARY_PAGES_FROM_END, 1);
  await goTo(target);
  const emptyBackSide =
    pdf === opened && pageNumber === target && inkShare() < EMPTY_PAGE_INK && target > 1;
  if (emptyBackSide) await goTo(opened.numPages - 2 * SUMMARY_PAGES_FROM_END - 1);
};

const openPdf = async (id) => {
  pdf = null;
  void pdfTask?.destroy();
  $("canvas").width = 0;
  $("pages").textContent = "–";
  $("pdf-status").textContent = "Opening the PDF…";
  pdfTask = getDocument({ url: `/api/affidavits/${id}/pdf`, wasmUrl: "/pdfjs/wasm/" });
  try {
    const opened = await pdfTask.promise;
    if (current !== id) return;
    pdf = opened;
    $("pages").textContent = String(pdf.numPages);
    $("pdf-status").textContent = "";
    zoom = 1;
    turn = 0;
    await goToSummary();
  } catch (error) {
    if (current === id) $("pdf-status").textContent = `The PDF did not open: ${error.message}`;
  }
};

const readAmount = async (input, output) => {
  const text = input.value.trim();
  if (text === "") {
    output.textContent = "";
    return null;
  }
  const { rupees } = await api(`/api/amount?text=${encodeURIComponent(text)}`);
  if (input.value.trim() !== text) return readAmount(input, output);
  output.classList.toggle("bad", rupees === null);
  output.textContent =
    rupees === null
      ? "Not a plain amount. Use whole rupees, joined with +."
      : `= ${rupeeText(rupees)}${rupees >= 1e5 ? ` (${(rupees / (rupees >= 1e7 ? 1e7 : 1e5)).toFixed(2)} ${rupees >= 1e7 ? "crore" : "lakh"})` : ""}`;
  if (rupees === null) throw new Error("one amount could not be read");
  return rupees;
};

const pageOf = (input, what) => {
  const number = Number(input.value);
  if (!Number.isInteger(number) || number < 1 || (pdf !== null && number > pdf.numPages)) {
    throw new Error(`${what}: give the page it is printed on`);
  }
  return number;
};

const showCaseFields = () => {
  const status = $("cases-status").value;
  $("cases-page-label").hidden = status !== "none_declared";
  $("add-case").hidden = status !== "declared";
  $("cases").hidden = status !== "declared";
};

const addCase = (item) => {
  const box = $("case").content.firstElementChild.cloneNode(true);
  const [text, status, page, remove] = [
    box.querySelector("textarea"),
    box.querySelector("select"),
    box.querySelector("input"),
    box.querySelector("button"),
  ];
  text.value = item?.description ?? "";
  status.value = item?.status ?? "pending";
  page.value = String(item?.page ?? pageNumber);
  remove.addEventListener("click", () => {
    box.remove();
    dirty = true;
  });
  $("cases").append(box);
  return text;
};

const fillForm = (row) => {
  for (const name of ["assets", "liabilities"]) {
    $(name).value = row[name] === null ? "" : row[name].rupees.toLocaleString("en-IN");
    $(`${name}-page`).value = row[name]?.page ?? "";
    void readAmount($(name), $(`${name}-sum`)).catch(() => {});
  }
  $("education").value = row.education?.text ?? "";
  $("education-page").value = row.education?.page ?? "";
  $("cases-status").value = row.criminalCases.status;
  $("cases-page").value = row.criminalCases.page ?? "";
  $("cases").replaceChildren();
  for (const item of row.criminalCases.cases ?? []) addCase(item);
  showCaseFields();
  dirty = false;
};

const showCheck = (row) => {
  for (const name of ["again-assets", "again-liabilities"]) {
    $(name).value = "";
    $(`${name}-sum`).textContent = "";
  }
  $("read-ok").checked = false;
  const cases =
    row.criminalCases.status === "declared"
      ? row.criminalCases.cases.map((c) => `• ${c.description} (${c.status}, page ${c.page})`)
      : [`none declared (page ${row.criminalCases.page})`];
  $("read-through").textContent = [
    `Education (page ${row.education.page}): ${row.education.text}`,
    "Criminal cases:",
    ...cases,
  ].join("\n");
};

const showForm = (checking) => {
  $("entry").hidden = checking;
  $("check").hidden = !checking;
};

const showQueue = () => {
  const seats = $("seats");
  const groups = Map.groupBy(queue, (row) => row.electionId);
  seats.replaceChildren(
    ...[...groups].map(([electionId, rows]) => {
      const group = document.createElement("optgroup");
      group.label = electionId;
      group.append(
        ...rows.map((row) => {
          const option = new Option(
            `${row.number} ${row.seat} · ${row.name} · ${STATES[row.state]}`,
            row.candidacyId,
          );
          return option;
        }),
      );
      return group;
    }),
  );
  if (current !== null) seats.value = current;
  const count = (state) => queue.filter((row) => row.state === state).length;
  $("progress").textContent =
    `${count("fill")} to fill · ${count("check")} to check · ${count("done")} verified`;
};

const open = async (id) => {
  current = id;
  dirty = false;
  $("seats").value = id;
  history.replaceState(null, "", `#${id}`);
  const listed = queue.find((row) => row.candidacyId === id);
  $("title").textContent = `${listed.number} ${listed.seat}: ${listed.name}`;
  showForm(false);
  $("entry").hidden = true;
  void openPdf(id);
  const row = await api(`/api/affidavits/${id}`);
  if (current !== id) return;
  version = row.version;
  $("portal").href = row.portalUrl;
  fillForm(row);
  if (row.state === "check") showCheck(row);
  showForm(row.state === "check");
  say(row.state === "done" ? "Verified. Saving again asks for a new second check." : "");
};

const mayLeave = () => !dirty || confirm("Leave without saving this affidavit?");

const openNext = async () => {
  const at = queue.findIndex((row) => row.candidacyId === current);
  const order = [...queue.slice(at + 1), ...queue.slice(0, at + 1)];
  const next =
    order.find((row) => row.state === "fill") ?? order.find((row) => row.state === "check");
  if (next === undefined) say("Every affidavit is verified.");
  else await open(next.candidacyId);
};

const refresh = async () => {
  queue = await api("/api/queue");
  showQueue();
};

const run = (task) => async (event) => {
  event?.preventDefault();
  try {
    await task(event);
  } catch (error) {
    say(`${error.message[0].toUpperCase()}${error.message.slice(1)}`, true);
  }
};

const save = async () => {
  const id = current;
  const figure = async (name) => {
    const rupees = await readAmount($(name), $(`${name}-sum`));
    return rupees === null ? null : { rupees, page: pageOf($(`${name}-page`), name) };
  };
  const status = $("cases-status").value;
  const education = $("education").value.trim();
  const entry = {
    assets: await figure("assets"),
    liabilities: await figure("liabilities"),
    education:
      education === "" ? null : { text: education, page: pageOf($("education-page"), "education") },
    criminalCases:
      status === "none_declared"
        ? { status, page: pageOf($("cases-page"), "criminal cases") }
        : status === "declared"
          ? {
              status,
              cases: [...$("cases").children].map((box) => ({
                description: box.querySelector("textarea").value,
                status: box.querySelector("select").value,
                page: pageOf(box.querySelector("input"), "criminal case"),
              })),
            }
          : { status },
  };
  if (id !== current) return;
  await api(`/api/affidavits/${id}`, entry);
  dirty = false;
  await refresh();
  const state = queue.find((row) => row.candidacyId === id).state;
  await open(id);
  say(state === "check" ? "Saved. Now the second check." : "Saved. Some parts are still empty.");
};

const check = async () => {
  if (!$("read-ok").checked) throw new Error("tick the box once education and cases match the PDF");
  const id = current;
  const typed = {
    version,
    assets: await readAmount($("again-assets"), $("again-assets-sum")),
    liabilities: await readAmount($("again-liabilities"), $("again-liabilities-sum")),
  };
  if (typed.assets === null || typed.liabilities === null) throw new Error("type both amounts");
  if (id !== current) return;
  const result = await api(`/api/affidavits/${id}/check`, typed);
  if (!result.verified) {
    throw new Error(
      `the ${result.differs.join(" and ")} do not match the first entry. Look at the PDF again, or edit the first entry.`,
    );
  }
  await refresh();
  await open(id);
};

const PAGE_FOR = {
  assets: "assets-page",
  liabilities: "liabilities-page",
  education: "education-page",
};
for (const [name, pageField] of Object.entries(PAGE_FOR)) {
  $(name).addEventListener("input", () => {
    if ($(pageField).value === "") $(pageField).value = String(pageNumber);
  });
}
for (const name of ["assets", "liabilities", "again-assets", "again-liabilities"]) {
  $(name).addEventListener("input", () => {
    void readAmount($(name), $(`${name}-sum`)).catch(() => {});
  });
}
$("entry").addEventListener("input", () => {
  dirty = true;
});
$("cases-status").addEventListener("change", () => {
  if ($("cases-status").value === "none_declared" && $("cases-page").value === "") {
    $("cases-page").value = String(pageNumber);
  }
  if ($("cases-status").value === "declared" && $("cases").childElementCount === 0) addCase();
  showCaseFields();
});
$("add-case").addEventListener("click", () => {
  addCase().focus();
  dirty = true;
});
$("entry").addEventListener("submit", run(save));
$("check").addEventListener("submit", run(check));
$("edit").addEventListener("click", () => showForm(false));
$("next").addEventListener(
  "click",
  run(async () => {
    if (mayLeave()) await openNext();
  }),
);
$("seats").addEventListener(
  "change",
  run(async () => {
    if (mayLeave()) await open($("seats").value);
    else $("seats").value = current;
  }),
);
$("page").addEventListener("change", () => goTo(Number($("page").value)));
$("prev-page").addEventListener("click", () => goTo(pageNumber - 1));
$("next-page").addEventListener("click", () => goTo(pageNumber + 1));
$("to-summary").addEventListener("click", goToSummary);
const setZoom = (factor) => {
  zoom = Math.min(Math.max(zoom * factor, 0.5), 5);
  void draw();
};
$("zoom-in").addEventListener("click", () => setZoom(1.3));
$("zoom-out").addEventListener("click", () => setZoom(1 / 1.3));
$("rotate").addEventListener("click", () => {
  turn = (turn + 90) % 360;
  void draw();
});
addEventListener("keydown", (event) => {
  if (event.key !== "PageDown" && event.key !== "PageUp") return;
  event.preventDefault();
  goTo(pageNumber + (event.key === "PageDown" ? 1 : -1));
});
$("side").addEventListener("input", () => {
  if ($("message").classList.contains("bad")) say("");
});
addEventListener("beforeunload", (event) => {
  if (dirty) event.preventDefault();
});

await run(async () => {
  await refresh();
  const asked = queue.find((row) => row.candidacyId === location.hash.slice(1));
  if (asked !== undefined) await open(asked.candidacyId);
  else if (queue.length === 0) say("No affidavits imported yet. Run affidavits:eci first.");
  else await openNext();
})();
