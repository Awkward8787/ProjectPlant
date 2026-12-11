import { Button } from "@astryxdesign/core/Button";
import { useEffect, useState } from "react";
import { HtstScreen } from "./hmi/HtstScreen.tsx";
import { Overview } from "./hmi/Overview.tsx";
import { CitedInline } from "./hmi/Reading.tsx";
import { HTST_PATH, OVERVIEW_PATH, useRoute } from "./hmi/useRoute.ts";
import { identity } from "./plant/identity.ts";
import { loadSession, saveSession } from "./plant/session.ts";
import type { TrainingSessionState } from "./plant/types.ts";
import { TrainingApp, TrainingNav } from "./training/TrainingApp.tsx";
import { parseTrainingHash, type TrainingRoute } from "./training/routes.ts";

export function App() {
  const trainingRoute = useTrainingRoute();
  if (trainingRoute) {
    return (
      <div className="shell">
        <a className="skip" href="#hmi-main">
          Project Plant
        </a>
        <TrainingNav />
        <main id="hmi-main">
          <TrainingApp route={trainingRoute} />
        </main>
      </div>
    );
  }
  return <PlantShell />;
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

function PlantShell() {
  const { path, navigate } = useRoute();
  const [session, setSession] = useState<TrainingSessionState>(() => loadSession(window.localStorage));

  useEffect(() => {
    saveSession(window.localStorage, session);
  }, [session]);

  const openHtst = () => {
    setSession((current) => ({ ...current, selectedAreaId: "HTST" }));
    navigate(HTST_PATH);
  };

  return (
    <div
      className={[path === HTST_PATH ? "shell shell-htst" : "shell", session.disclaimerAcknowledged ? "disclaimer-acked" : ""]
        .filter(Boolean)
        .join(" ")}
    >
      <a className="skip" href="#hmi-main">
        Project Plant
      </a>
      <header className="masthead">
        <p className="kicker">Project Plant</p>
        <p>
          <CitedInline label="Client" cited={identity.client} />.{" "}
          <CitedInline label="Project" cited={identity.projectName} />.
        </p>
        <p>
          Project <CitedInline label="Project number" cited={identity.projectNumber} />.{" "}
          <CitedInline label="City" cited={identity.city} />.{" "}
          <CitedInline label="Engineer" cited={identity.engineer} />. Drawing{" "}
          <CitedInline label="Drawing" cited={identity.drawingNumber} />,{" "}
          <CitedInline label="Drawing status" cited={identity.drawingStatus} />.
        </p>
        <p>
          Street <CitedInline label="Street" cited={identity.street} />. {identity.street.citation.doubt}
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

      <nav className="screen-nav" aria-label="Screens">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          label={identity.projectName.value}
          aria-pressed={path === OVERVIEW_PATH}
          onClick={() => navigate(OVERVIEW_PATH)}
        />
        <Button
          type="button"
          variant="secondary"
          size="lg"
          label={identity.htstSystemTag.value}
          aria-pressed={path === HTST_PATH}
          onClick={openHtst}
        />
        <Button href="#/train" label="Training" size="lg" variant="secondary" />
      </nav>

      <main id="hmi-main">
        {path === HTST_PATH ? (
          <HtstScreen />
        ) : (
          <Overview
            selectedAreaId={session.selectedAreaId}
            onSelectArea={(areaId) =>
              setSession((current) => ({
                ...current,
                selectedAreaId: areaId,
              }))
            }
            onOpenHtst={openHtst}
          />
        )}
      </main>
    </div>
  );
}
