import { Button } from "@astryxdesign/core/Button";
import { useEffect, useState } from "react";
import { areas } from "./plant/areas.ts";
import { identity } from "./plant/identity.ts";
import { openQuestions } from "./plant/questions.ts";
import { parameters } from "./plant/parameters.ts";
import { loadSession, saveSession } from "./plant/session.ts";
import { tags } from "./plant/tags.ts";
import { unresolvedClaims } from "./plant/unresolved.ts";
import type { Confidence, TrainingSessionState } from "./plant/types.ts";
import { TrainingApp, TrainingNav } from "./training/TrainingApp.tsx";
import { parseTrainingHash, type TrainingRoute } from "./training/routes.ts";

export function App() {
  const route = useTrainingRoute();
  return (
    <div className="shell">
      <TrainingNav />
      {route ? <TrainingApp route={route} /> : <ReferenceHome />}
    </div>
  );
}

function useTrainingRoute(): TrainingRoute | null {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return parseTrainingHash(hash);
}

function ReferenceHome() {
  const [session, setSession] = useState<TrainingSessionState>(() => loadSession(window.localStorage));

  useEffect(() => {
    saveSession(window.localStorage, session);
  }, [session]);

  const selected = areas.find((area) => area.id === session.selectedAreaId) ?? null;
  const legal = parameters.find((parameter) => parameter.id === "legal-temperature");

  return (
    <>
      <header className="masthead">
        <p className="kicker">Project Plant</p>
        <h1>HTST #4 training reference</h1>
        <p>
          {identity.client.value}. {identity.projectName.value}.
        </p>
        <p>
          Project <strong>{identity.projectNumber.value}</strong>. {identity.city.value}.{" "}
          {identity.engineer.value}. Drawing {identity.drawingNumber.value},{" "}
          {identity.drawingStatus.value}.
        </p>
        <p>
          Street{" "}
          <ConfidenceText confidence={identity.street.citation.confidence}>
            {identity.street.value}
          </ConfidenceText>
          . {identity.street.citation.doubt}
        </p>
      </header>

      <p className="disclaimer" role="note">
        This is a training aid for control-room practice. It is not a substitute for plant SOPs or
        qualified training.
      </p>
      <Button
        type="button"
        variant="secondary"
        size="lg"
        label={session.disclaimerAcknowledged ? "Disclaimer acknowledged" : "Acknowledge disclaimer"}
        aria-pressed={session.disclaimerAcknowledged}
        onClick={() =>
          setSession((current) => ({
            ...current,
            disclaimerAcknowledged: true,
          }))
        }
      />

      <div className="workspace">
        <nav aria-label="Plant areas">
          <ul className="area-list">
            {areas.map((area) => (
              <li key={area.id}>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  label={area.name.value}
                  aria-pressed={session.selectedAreaId === area.id}
                  onClick={() =>
                    setSession((current) => ({
                      ...current,
                      selectedAreaId: area.id,
                    }))
                  }
                />
              </li>
            ))}
          </ul>
        </nav>

        <section className="detail" aria-live="polite">
          {selected ? (
            <>
              <h2>{selected.name.value}</h2>
              <p>{selected.summary.value}</p>
              <p className="cite">
                Source {selected.summary.citation.source}. Confidence{" "}
                <ConfidenceText confidence={selected.summary.citation.confidence}>
                  {selected.summary.citation.confidence}
                </ConfidenceText>
                .
              </p>
              {selected.id === "HTST" && legal ? (
                <div className="legal">
                  <h3>{legal.name.value}</h3>
                  <p className="legal-value">{legal.value.value}</p>
                  <p>
                    {legal.unit.value}. Source {legal.value.citation.source}.
                  </p>
                  <h3>HTST #4 spec tags</h3>
                  <ul className="tag-list">
                    {tags.map((tag) => (
                      <li key={tag.id}>
                        <span className="tag-id">{tag.tag.value}</span>
                        <span>{tag.function.value}</span>
                        <ConfidenceText confidence={tag.tag.citation.confidence}>
                          {tag.tag.citation.confidence}
                        </ConfidenceText>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <h2>Select an area</h2>
              <p>{openQuestions.length} open questions remain in the source set.</p>
              <h3>Not encoded</h3>
              <ul className="unresolved">
                {unresolvedClaims.map((claim) => (
                  <li key={claim.id}>
                    <ConfidenceText confidence={claim.topic.citation.confidence}>
                      {claim.topic.value}
                    </ConfidenceText>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function ConfidenceText({
  confidence,
  children,
}: {
  confidence: Confidence;
  children: string;
}) {
  const abnormal = confidence === "low" || confidence === "inferred";
  return <span className={abnormal ? "abnormal" : undefined}>{children}</span>;
}
