import { labels, type Locale } from "@team-republic/client";
import type { PartyListing } from "@team-republic/contracts";
import { symbolImageUrl } from "../lib/party-symbols.ts";

export function PartySymbol({
  symbol,
  locale,
  className,
}: {
  symbol: PartyListing["symbol"];
  locale: Locale;
  className: string;
}) {
  const image = symbol === null ? null : symbolImageUrl(symbol.name);
  return symbol === null || image === null ? null : (
    <img
      src={image}
      alt={labels[locale].symbolIn(symbol.year, symbol.name)}
      title={labels[locale].symbolIn(symbol.year, symbol.name)}
      loading="lazy"
      className={`object-contain ${className}`}
    />
  );
}
