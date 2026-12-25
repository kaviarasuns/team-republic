import type { House } from "@team-republic/contracts";

export const seatPage = (house: House) =>
  house === "lok_sabha" ? "/mps/$constituencyId" : "/constituencies/$constituencyId";
