import { useAtomValue } from "@effect/atom-react";
import { labels, type Locale, NO_RESULT_COLOR, OTHER_COLOR } from "@team-republic/client";
import type { DistrictSeatToday, PartyId } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import {
  assemblyBoundariesAtom,
  BOUNDARIES_SOURCE,
  ringsOf,
  type SeatFeature,
} from "../lib/boundaries.ts";
import { displayName } from "../lib/names.ts";
import {
  fitFrame,
  type Projection,
  seatCentre,
  seatPath,
  spreadApart,
} from "../lib/puzzle-geometry.ts";
import { useRetry } from "../lib/use-retry.ts";

const FRAME = { width: 400, height: 340, padding: 30 } as const;

const STATE_FRAME = { width: 96, height: 120, padding: 4 } as const;

const NUMBER_GAP = 24;

export const seatColor = (
  { isVacant, lastResult }: DistrictSeatToday,
  colors: ReadonlyMap<PartyId, string>,
): string => {
  if (isVacant || lastResult === null) return NO_RESULT_COLOR;
  const { party } = lastResult.winner;
  return (party === null ? undefined : colors.get(party.id)) ?? OTHER_COLOR;
};

const joinedPath = (features: ReadonlyArray<SeatFeature>, projection: Projection): string =>
  features.map((feature) => seatPath(feature, projection)).join("");

export function DistrictMap({
  seats,
  colors,
  locale,
}: {
  seats: ReadonlyArray<DistrictSeatToday>;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const boundaries = useAtomValue(assemblyBoundariesAtom);
  return (
    <figure className="rounded-xl bg-white shadow-card lg:sticky lg:top-20">
      <div className="grid aspect-[400/340] items-center">
        <AsyncResultView
          result={boundaries}
          retry={useRetry(assemblyBoundariesAtom)}
          locale={locale}
          onSuccess={({ features }) => (
            <Drawing features={features} seats={seats} colors={colors} locale={locale} />
          )}
        />
      </div>
      <figcaption className="flex min-h-[8.5rem] items-center gap-4 border-t border-neutral-100 px-3.5 py-3 text-xs text-neutral-600">
        {AsyncResult.isSuccess(boundaries) ? (
          <InState features={boundaries.value.features} seats={seats} />
        ) : null}
        <p>
          {L.districtMapNote}{" "}
          {seats.some(({ isVacant }) => isVacant) ? `${L.districtMapVacant} ` : null}
          {L.boundaries}:{" "}
          <a
            href={BOUNDARIES_SOURCE.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-neutral-900"
          >
            {BOUNDARIES_SOURCE.name}
          </a>{" "}
          ({BOUNDARIES_SOURCE.licence})
        </p>
      </figcaption>
    </figure>
  );
}

function Drawing({
  features,
  seats,
  colors,
  locale,
}: {
  features: ReadonlyArray<SeatFeature>;
  seats: ReadonlyArray<DistrictSeatToday>;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const { shapes, outline, nearby } = useMemo(() => {
    const featureOf = new Map(features.map((feature) => [feature.properties.seat, feature]));
    const drawn = seats.flatMap((seat) => {
      const feature = featureOf.get(seat.number);
      return feature === undefined ? [] : [{ seat, feature }];
    });
    const own = drawn.map(({ feature }) => feature);
    const close = fitFrame(own, FRAME);
    const spots = spreadApart(
      own.map((feature) => close.project(seatCentre(feature))),
      NUMBER_GAP,
      FRAME,
    );
    const isInFrame = (feature: SeatFeature) =>
      ringsOf(feature)
        .flat()
        .some((point) => {
          const [x, y] = close.project(point);
          return x > 0 && x < FRAME.width && y > 0 && y < FRAME.height;
        });
    return {
      shapes: drawn.map(({ seat, feature }, index) => ({
        seat,
        path: seatPath(feature, close),
        spot: spots[index],
      })),
      outline: joinedPath(own, close),
      nearby: joinedPath(
        features.filter((feature) => !own.includes(feature) && isInFrame(feature)),
        close,
      ),
    };
  }, [features, seats]);

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}
      className="block h-auto w-full rounded-t-xl"
    >
      <path d={nearby} className="fill-neutral-100 stroke-neutral-300" />
      <path d={outline} strokeWidth="5" strokeLinejoin="round" className="stroke-neutral-800" />
      {shapes.map(({ seat, path }) => {
        const shape = (
          <path
            d={path}
            fill={seatColor(seat, colors)}
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="stroke-white"
          >
            <title>{displayName(seat.name, locale)}</title>
          </path>
        );
        return seat.lastResult === null ? (
          <g key={seat.number}>{shape}</g>
        ) : (
          <Link
            key={seat.number}
            to="/constituencies/$constituencyId"
            params={{ constituencyId: seat.lastResult.constituencyId }}
            tabIndex={-1}
            className="hover:opacity-80"
          >
            {shape}
          </Link>
        );
      })}
      {shapes.map(({ seat, spot }) =>
        spot === undefined ? null : (
          <text
            key={seat.number}
            x={spot[0]}
            y={spot[1]}
            textAnchor="middle"
            dominantBaseline="central"
            strokeWidth="3.5"
            strokeLinejoin="round"
            className="pointer-events-none fill-neutral-900 stroke-white text-[13px] font-semibold [paint-order:stroke]"
          >
            {seat.number}
          </text>
        ),
      )}
    </svg>
  );
}

function InState({
  features,
  seats,
}: {
  features: ReadonlyArray<SeatFeature>;
  seats: ReadonlyArray<DistrictSeatToday>;
}) {
  const { state, district } = useMemo(() => {
    const whole = fitFrame(features, STATE_FRAME);
    const numbers = new Set(seats.map(({ number }) => number));
    return {
      state: joinedPath(features, whole),
      district: joinedPath(
        features.filter(({ properties }) => numbers.has(properties.seat)),
        whole,
      ),
    };
  }, [features, seats]);
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${STATE_FRAME.width} ${STATE_FRAME.height}`}
      className="h-28 shrink-0"
    >
      <path d={state} strokeWidth="0.4" className="fill-neutral-300 stroke-neutral-300" />
      <path d={district} strokeWidth="2" className="fill-neutral-900 stroke-neutral-900" />
    </svg>
  );
}
