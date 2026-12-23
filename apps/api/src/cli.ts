export const parseCli = <A>(
  usage: string,
  parse: (args: ReadonlyArray<string>) => A,
  argv: ReadonlyArray<string> = process.argv.slice(2),
): A | null => {
  const args = argv.filter((arg) => arg !== "--");
  const isHelp = (arg: string | undefined) => arg === "--help" || arg === "-h";
  if (isHelp(args[0])) {
    console.log(usage);
    return null;
  }
  try {
    return parse(args);
  } catch (error) {
    if (args.some(isHelp)) {
      console.log(usage);
      return null;
    }
    console.error(`${error instanceof Error ? error.message : String(error)}\n\n${usage}`);
    process.exitCode = 2;
    return null;
  }
};

export const rejectUnknownFlags = (
  args: ReadonlyArray<string>,
  known: ReadonlyArray<string>,
): void => {
  const unknown = args.filter((arg) => arg.startsWith("-") && !known.includes(arg));
  if (unknown.length > 0) throw new Error(`unknown option ${unknown.join(", ")}`);
};

export const pickElections = <T extends { readonly electionId: string }>(
  ids: ReadonlyArray<string>,
  known: ReadonlyArray<T>,
): ReadonlyArray<T> =>
  ids.length === 0
    ? known
    : [...new Set(ids)].map((id) => {
        const found = known.find((entry) => entry.electionId === id);
        if (found === undefined) {
          throw new Error(
            `Unknown election ${id}. Known: ${known.map((entry) => entry.electionId).join(", ")}`,
          );
        }
        return found;
      });

export const parseElectionArgs = <T extends { readonly electionId: string }>(
  args: ReadonlyArray<string>,
  known: ReadonlyArray<T>,
  extraFlags: ReadonlyArray<string> = [],
) => {
  rejectUnknownFlags(args, ["--refresh", ...extraFlags]);
  return {
    elections: pickElections(
      args.filter((arg) => !arg.startsWith("-")),
      known,
    ),
    refresh: args.includes("--refresh"),
  };
};
