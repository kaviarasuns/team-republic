import { useAtomValue } from "@effect/atom-react";
import {
  candidateProfileAtom,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  partyText,
} from "@team-republic/client";
import type {
  Affidavit,
  Candidacy,
  CandidateId,
  LocalizedName,
  SourceRef,
} from "@team-republic/contracts";
import { Link, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AsyncResultView } from "../../src/async-result";
import { CandidateAvatar } from "../../src/candidate-avatar";
import { displayName } from "../../src/display-name";
import { ExternalLink } from "../../src/external-link";
import { useLocale } from "../../src/locale-context";
import { ReportPhotoForm } from "../../src/report-photo-form";
import { SourceLink } from "../../src/source-link";

const figureClass = "text-base text-neutral-900 underline dark:text-neutral-100";

/** Newest election first, whatever order the API sent. */
const newestFirst = (candidacies: readonly Candidacy[]): Candidacy[] =>
  [...candidacies].sort((a, b) => b.election.year - a.election.year);

const partyLine = (candidacy: Candidacy, locale: Locale): string =>
  candidacy.party === null ? labels[locale].independent : partyText(candidacy.party, locale);

/** A figure that opens the file it was read from; the text is also what a screen reader says. */
const Figure = ({ text, source }: { readonly text: string; readonly source: SourceRef }) => (
  <SourceLink accessibilityLabel={text} className={figureClass} source={source}>
    {text}
  </SourceLink>
);

/**
 * The candidacy's photo with its credit and "Report this photo", or the
 * initials placeholder with the "No licensed photo yet" note. "View on ECI"
 * links to the candidate's affidavit-portal page either way. No party colour
 * or symbol sits near the photo (product-doc "Candidate photos").
 */
const PhotoBlock = ({
  candidacy,
  name,
  locale,
}: {
  readonly candidacy: Candidacy;
  readonly name: LocalizedName;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const [hidden, setHidden] = useState(false);
  const photo = hidden ? null : candidacy.photo;

  return (
    <View>
      <View className="flex-row gap-3">
        <CandidateAvatar locale={locale} name={name} photo={photo} size="lg" />
        <View className="flex-1">
          {photo !== null ? (
            <>
              <ExternalLink url={photo.sourcePageUrl}>{photo.credit}</ExternalLink>
              {photo.licence.url !== null ? (
                <ExternalLink url={photo.licence.url}>{L.licence}</ExternalLink>
              ) : null}
            </>
          ) : (
            <Text className="text-sm text-neutral-600 dark:text-neutral-400">
              {L.noLicensedPhoto}
            </Text>
          )}
          {candidacy.eciProfileUrl !== null ? (
            <ExternalLink url={candidacy.eciProfileUrl}>{L.viewOnEci}</ExternalLink>
          ) : null}
        </View>
      </View>
      {/* After a report the refetched profile has no photo, so the form would
          unmount; the confirmation lives here instead. */}
      {hidden ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-3 text-sm text-neutral-700 dark:text-neutral-300"
        >
          {L.reportThanks}
        </Text>
      ) : candidacy.photo !== null ? (
        <ReportPhotoForm
          locale={locale}
          onReported={() => setHidden(true)}
          photoId={candidacy.photo.id}
        />
      ) : null}
    </View>
  );
};

const AffidavitBlock = ({
  affidavit,
  locale,
}: {
  readonly affidavit: Affidavit;
  readonly locale: Locale;
}) => {
  const L = labels[locale];

  if (affidavit.status === "not_available") {
    return (
      <Text className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">
        {L.affidavitNotAvailable}
      </Text>
    );
  }

  const withPage = (text: string, source: SourceRef) =>
    source.page == null ? text : `${text} (${L.page(source.page)})`;
  const notRead = (label: string) => (
    <Text className="mt-2 text-base text-neutral-900 dark:text-neutral-100">
      {label}: <Text className="text-neutral-600 dark:text-neutral-400">{L.notReadYet}</Text>
    </Text>
  );
  const cases = affidavit.criminalCases;
  const anyFigure =
    affidavit.assets !== null ||
    affidavit.liabilities !== null ||
    affidavit.education !== null ||
    cases.status !== "not_read";

  return (
    <View className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">
      <Text
        accessibilityRole="header"
        className="text-base font-medium text-neutral-900 dark:text-neutral-100"
      >
        {L.affidavit}
      </Text>
      {anyFigure && !affidavit.reviewed ? (
        <Text className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
          {L.affidavitUnreviewed}
        </Text>
      ) : null}
      {affidavit.assets !== null ? (
        <Figure
          source={affidavit.assets.source}
          text={withPage(
            `${L.assets}: ₹${formatNumber(affidavit.assets.rupees, locale)}`,
            affidavit.assets.source,
          )}
        />
      ) : (
        notRead(L.assets)
      )}
      {affidavit.liabilities !== null ? (
        <Figure
          source={affidavit.liabilities.source}
          text={withPage(
            `${L.liabilities}: ₹${formatNumber(affidavit.liabilities.rupees, locale)}`,
            affidavit.liabilities.source,
          )}
        />
      ) : (
        notRead(L.liabilities)
      )}
      {affidavit.education !== null ? (
        <Figure
          source={affidavit.education.source}
          text={withPage(
            `${L.education}: ${affidavit.education.declared}`,
            affidavit.education.source,
          )}
        />
      ) : (
        notRead(L.education)
      )}
      {cases.status === "declared" ? (
        <View className="mt-2">
          <Text className="text-base text-neutral-900 dark:text-neutral-100">
            {L.criminalCases}:
          </Text>
          {cases.cases.map((criminalCase, index) => (
            <View
              key={index}
              className="mt-2 border-l-2 border-neutral-300 pl-3 dark:border-neutral-700"
            >
              <Text className="text-sm text-neutral-800 dark:text-neutral-200">
                {criminalCase.description}
              </Text>
              <SourceLink
                accessibilityLabel={`${L.source}: ${criminalCase.description}`}
                className="text-sm text-neutral-700 underline dark:text-neutral-300"
                source={criminalCase.source}
              >
                {withPage(L.source, criminalCase.source)}
              </SourceLink>
            </View>
          ))}
        </View>
      ) : cases.status === "none_declared" ? (
        <Figure
          source={cases.source}
          text={withPage(`${L.criminalCases}: ${L.noCasesDeclared}`, cases.source)}
        />
      ) : (
        notRead(L.criminalCases)
      )}
      <SourceLink
        accessibilityLabel={L.affidavitPdf}
        className="text-sm text-neutral-700 underline dark:text-neutral-300"
        source={affidavit.document}
      >
        {L.affidavitPdf}
      </SourceLink>
    </View>
  );
};

const CandidacyDetails = ({
  candidacy,
  locale,
}: {
  readonly candidacy: Candidacy;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const constituencyName = displayName(candidacy.constituency.name, locale);

  return (
    <View className="mt-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-sm text-neutral-600 dark:text-neutral-400">
            {displayName(candidacy.election.name, locale)} · {candidacy.election.year}
          </Text>
          <Link asChild href={`/constituency/${candidacy.constituency.id}`}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${L.constituency}: ${constituencyName}`}
              className="min-h-11 justify-center self-start active:opacity-70"
            >
              <Text className="text-lg font-semibold text-neutral-900 underline dark:text-neutral-100">
                {constituencyName}
              </Text>
            </Pressable>
          </Link>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">
            {partyLine(candidacy, locale)}
          </Text>
        </View>
        {candidacy.isWinner ? (
          <View className="rounded-md border border-neutral-400 px-2 py-1 dark:border-neutral-500">
            <Text className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
              {L.winner}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="mt-2 flex-row flex-wrap items-center gap-x-4">
        <Figure
          source={candidacy.source}
          text={`${L.votes}: ${formatNumber(candidacy.totalVotes, locale)}`}
        />
        <Figure
          source={candidacy.source}
          text={`${L.voteShare}: ${formatPercent(candidacy.voteShare, locale)}`}
        />
      </View>
      <AffidavitBlock affidavit={candidacy.affidavit} locale={locale} />
    </View>
  );
};

export default function CandidateProfileScreen() {
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const candidateId = id as CandidateId;
  const profileAtom = useMemo(() => candidateProfileAtom(candidateId), [candidateId]);
  const result = useAtomValue(profileAtom);

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <AsyncResultView locale={locale} result={result}>
        {(profile) => (
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text
              accessibilityRole="header"
              className="pb-4 text-2xl font-semibold text-neutral-900 dark:text-neutral-100"
            >
              {displayName(profile.name, locale)}
            </Text>
            {newestFirst(profile.candidacies).map((candidacy) => (
              <View
                key={`${candidacy.election.id}-${candidacy.constituency.id}`}
                className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <PhotoBlock candidacy={candidacy} locale={locale} name={profile.name} />
                <CandidacyDetails candidacy={candidacy} locale={locale} />
              </View>
            ))}
          </ScrollView>
        )}
      </AsyncResultView>
    </View>
  );
}
