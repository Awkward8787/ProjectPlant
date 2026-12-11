import { Button } from "@astryxdesign/core/Button";
import { useMemo, useState } from "react";
import type { Confidence } from "../plant/types.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";
import { buildUpsetDrills, type CitedFact, type DrillChoice, type UpsetDrill } from "./drills.ts";
import { listErrata } from "./errata-view.ts";
import { searchTags, type TagLookupResult } from "./lookup.ts";
import { catalogReadPort } from "./port.ts";
import { buildQuizBank, type Flashcard, type QuizQuestion } from "./questions.ts";
import type { TrainingRoute } from "./routes.ts";
import { scoreChoice, scoreDrillSet, type DrillScore } from "./scoring.ts";
import { buildStudyGuides, type StudyGuide } from "./study.ts";

const NAV = [
  ["#/", "Reference"],
  ["#/train", "Training"],
  ["#/train/drills", "Drills"],
  ["#/train/tags", "Tags"],
  ["#/train/quiz", "Quiz"],
  ["#/train/cards", "Cards"],
  ["#/train/study", "Study"],
  ["#/train/errata", "Errata"],
] as const;

export function TrainingNav() {
  return (
    <nav className="train-nav" aria-label="Training">
      {NAV.map(([href, label]) => (
        <Button key={href} href={href} label={label} size="lg" variant="secondary" />
      ))}
    </nav>
  );
}

export function TrainingApp({ route }: { route: TrainingRoute }) {
  const port = useMemo(() => catalogReadPort(), []);
  const drills = useMemo(() => buildUpsetDrills(port), [port]);
  const bank = useMemo(() => buildQuizBank(), []);
  const guides = useMemo(() => buildStudyGuides(port), [port]);
  const errata = useMemo(() => listErrata(), []);

  return (
    <div className="training">
      <p className="disclaimer" role="note">
        Training aid for control-room practice. Not a substitute for plant SOPs or qualified training.
        Drills score a cited choice. Upset drills show the process model and the sequence machine. They are not the plant.
      </p>
      {route.name === "home" ? <TrainingHome drillCount={drills.length} dropped={bank.dropped.length} /> : null}
      {route.name === "drills" ? <DrillList drills={drills} /> : null}
      {route.name === "drill" ? <DrillScreen key={route.id} drills={drills} id={route.id} /> : null}
      {route.name === "tags" ? <TagScreen /> : null}
      {route.name === "quiz" ? <QuizScreen questions={bank.questions} dropped={bank.dropped} /> : null}
      {route.name === "cards" ? <CardScreen cards={bank.cards} /> : null}
      {route.name === "study" ? <StudyList guides={guides} /> : null}
      {route.name === "study-area" ? <StudyScreen key={route.id} guides={guides} id={route.id} /> : null}
      {route.name === "errata" ? <ErrataScreen rows={errata} /> : null}
    </div>
  );
}

function TrainingHome({ drillCount, dropped }: { drillCount: number; dropped: number }) {
  return (
    <section className="detail">
      <h1>Training</h1>
      <p>{drillCount} upset drills. Each answer is scored against the catalog and the explanation cites the spec.</p>
      <p>Tag lookup, a quiz, flashcards, a study guide for each plant area, and the 35 document discrepancies.</p>
      <p>{dropped} questions were left out because they have no source.</p>
    </section>
  );
}

function DrillList({ drills }: { drills: UpsetDrill[] }) {
  return (
    <section className="detail">
      <h1>Upset drills</h1>
      <ul className="area-list">
        {drills.map((drill) => (
          <li key={drill.id}>
            <Button href={`#/train/drills/${drill.id}`} label={drill.title} size="lg" variant="secondary" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function DrillScreen({ drills, id }: { drills: UpsetDrill[]; id: string }) {
  const drill = drills.find((item) => item.id === id);
  const [selectedId, setSelectedId] = useState("");
  if (!drill) {
    return (
      <section className="detail">
        <h1>Drill not in the catalog</h1>
        <Button href="#/train/drills" label="Back to drills" size="lg" variant="secondary" />
      </section>
    );
  }
  const score = selectedId
    ? scoreChoice({ correctChoiceId: drill.correctChoiceId, selectedChoiceId: selectedId })
    : null;
  return (
    <section className="detail">
      <h1>{drill.title}</h1>
      <p>{drill.situation}</p>
      <FactList facts={drill.facts} />
      {drill.engine ? (
        <p className="engine-result" role="status">
          Engine: flow diversion device {drill.engine.position}. {drill.engine.reasons.join(", ")}. Source{" "}
          {drill.engine.source}.
        </p>
      ) : null}
      <h2>{drill.prompt}</h2>
      <ChoiceList
        choices={drill.choices}
        correctChoiceId={drill.correctChoiceId}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      {score ? <ScoreLine score={score} /> : null}
      {score ? (
        <div className="explain" aria-live="polite">
          <p>{drill.explanation.text}</p>
          <p className="cite">
            Source {drill.explanation.source}. Confidence{" "}
            <ConfidenceBadge confidence={drill.explanation.confidence} />
          </p>
        </div>
      ) : null}
    </section>
  );
}

function FactList({ facts }: { facts: CitedFact[] }) {
  return (
    <ul className="fact-list">
      {facts.map((fact) => (
        <li key={fact.id} className="fact">
          <span className="fact-label">{fact.label}</span>
          <span className="fact-value">{fact.value}</span>
          <ConfidenceBadge confidence={fact.confidence} />
          <span className="cite">Source {fact.source}</span>
          {fact.doubt ? <span className="cite">{fact.doubt}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function ChoiceList({
  choices,
  correctChoiceId,
  selectedId,
  onSelect,
}: {
  choices: DrillChoice[];
  correctChoiceId: string;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      className="choice-list"
      role="group"
      aria-label="Choices"
      onKeyDown={(event) => {
        const index = Number(event.key) - 1;
        const choice = choices[index];
        if (!choice) return;
        event.preventDefault();
        onSelect(choice.id);
      }}
    >
      {choices.map((choice, index) => {
        const selected = selectedId === choice.id;
        const incorrect = selected && choice.id !== correctChoiceId;
        return (
          <Button
            key={choice.id}
            type="button"
            size="lg"
            variant="secondary"
            label={`${index + 1}. ${choice.label}`}
            aria-pressed={selected}
            className={incorrect ? "is-incorrect" : undefined}
            onClick={() => onSelect(choice.id)}
          />
        );
      })}
    </div>
  );
}

function ScoreLine({ score }: { score: DrillScore }) {
  return (
    <p>
      Score {score.points} of {score.maxPoints}.{" "}
      {score.correct ? "That choice matches the cited answer." : "That choice does not match the cited answer."}
    </p>
  );
}

function TagScreen() {
  const port = useMemo(() => catalogReadPort(), []);
  const [query, setQuery] = useState("");
  const results = searchTags(port, query);
  return (
    <section className="detail">
      <h1>Tag lookup</h1>
      <p>HTST #4 spec tags. Search by tag or function. The catalog has no separate interlock table. An interlock is shown only when a function sentence says so.</p>
      <input
        className="search"
        type="text"
        value={query}
        aria-label="Tag or function"
        onChange={(event) => setQuery(event.target.value)}
      />
      {query.trim().length === 0 ? (
        <p>{port.tags().length} tags. Type a tag or a function word.</p>
      ) : results.length === 0 ? (
        <p>No tag matches that text.</p>
      ) : (
        <ul className="fact-list">
          {results.map((result) => (
            <li key={result.id}>
              <TagDetail result={result} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TagDetail({ result }: { result: TagLookupResult }) {
  return (
    <article className="fact">
      <h2>
        {result.tag} <ConfidenceBadge confidence={result.confidence} />
      </h2>
      <p>
        Function: {result.function} <ConfidenceBadge confidence={result.functionConfidence} />
      </p>
      <p className="cite">Source {result.source}</p>
      {result.doubt ? <p className="cite">{result.doubt}</p> : null}
      <h3>Interlocks</h3>
      {result.interlocks.length === 0 ? (
        <p>No interlock sentence is recorded for this tag.</p>
      ) : (
        <ul className="area-list">
          {result.interlocks.map((item) => (
            <li key={`${item.source}-${item.text}`}>
              {item.text} <ConfidenceBadge confidence={item.confidence} />
              <span className="cite"> Source {item.source}</span>
            </li>
          ))}
        </ul>
      )}
      <p>
        Spec table {result.specTable} <ConfidenceBadge confidence={result.specTableConfidence} />
      </p>
      <p className="cite">Source {result.specTableSource}</p>
      <p>
        PID404 match: {result.pid404Match.length > 0 ? result.pid404Match : "None recorded"}{" "}
        <ConfidenceBadge confidence={result.pid404Confidence} />
      </p>
      <p className="cite">Source {result.pid404Source}</p>
    </article>
  );
}

function QuizScreen({
  questions,
  dropped,
}: {
  questions: QuizQuestion[];
  dropped: { id: string; prompt: string; reason: string }[];
}) {
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [scores, setScores] = useState<DrillScore[]>([]);
  const [note, setNote] = useState("");
  const question = questions[index];
  const finished = index >= questions.length;

  if (finished) {
    const total = scoreDrillSet(scores);
    return (
      <section className="detail">
        <h1>Quiz</h1>
        <p>
          Score {total.points} of {total.maxPoints}.
        </p>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          label="Start again"
          onClick={() => {
            setIndex(0);
            setSelectedId("");
            setScores([]);
            setNote("");
          }}
        />
        <DroppedList dropped={dropped} />
      </section>
    );
  }

  if (!question) {
    return (
      <section className="detail">
        <h1>Quiz</h1>
        <p>No sourced question is available.</p>
      </section>
    );
  }

  const score = selectedId
    ? scoreChoice({ correctChoiceId: question.correctChoiceId, selectedChoiceId: selectedId })
    : null;

  return (
    <section className="detail">
      <h1>Quiz</h1>
      <p>
        Question {index + 1} of {questions.length}
      </p>
      <h2>{question.prompt}</h2>
      <p className="cite">
        Source {question.source} <ConfidenceBadge confidence={question.confidence} />
      </p>
      {question.doubt ? <p className="cite">{question.doubt}</p> : null}
      <ChoiceList
        choices={question.choices}
        correctChoiceId={question.correctChoiceId}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setNote("");
        }}
      />
      {score ? <ScoreLine score={score} /> : null}
      {note ? <p>{note}</p> : null}
      <Button
        type="button"
        size="lg"
        variant="secondary"
        label="Next question"
        onClick={() => {
          if (!score) {
            setNote("Choose an answer.");
            return;
          }
          setScores((current) => [...current, score]);
          setSelectedId("");
          setNote("");
          setIndex((current) => current + 1);
        }}
      />
      <DroppedList dropped={dropped} />
    </section>
  );
}

function DroppedList({ dropped }: { dropped: { id: string; prompt: string; reason: string }[] }) {
  return (
    <details className="detail">
      <summary>Left out, no source ({dropped.length})</summary>
      <ul className="area-list">
        {dropped.map((item) => (
          <li key={item.id}>
            {item.id}: {item.prompt}
          </li>
        ))}
      </ul>
    </details>
  );
}

function CardScreen({ cards }: { cards: Flashcard[] }) {
  const [index, setIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const card = cards[index];
  if (!card) {
    return (
      <section className="detail">
        <h1>Flashcards</h1>
        <p>No sourced card is available.</p>
      </section>
    );
  }
  return (
    <section className="detail">
      <h1>Flashcards</h1>
      <p>
        Card {index + 1} of {cards.length}
      </p>
      <h2>{card.front}</h2>
      {showBack ? (
        <div className="explain" aria-live="polite">
          <p className="fact-value">{card.back}</p>
          <p className="cite">
            Source {card.source} <ConfidenceBadge confidence={card.confidence} />
          </p>
          {card.doubt ? <p className="cite">{card.doubt}</p> : null}
        </div>
      ) : (
        <p>Answer hidden.</p>
      )}
      <div className="choice-list">
        <Button
          type="button"
          size="lg"
          variant="secondary"
          label={showBack ? "Hide answer" : "Show answer"}
          aria-pressed={showBack}
          onClick={() => setShowBack((current) => !current)}
        />
        <Button
          type="button"
          size="lg"
          variant="secondary"
          label="Previous card"
          onClick={() => {
            setShowBack(false);
            setIndex((current) => (current === 0 ? cards.length - 1 : current - 1));
          }}
        />
        <Button
          type="button"
          size="lg"
          variant="secondary"
          label="Next card"
          onClick={() => {
            setShowBack(false);
            setIndex((current) => (current + 1) % cards.length);
          }}
        />
      </div>
    </section>
  );
}

function StudyList({ guides }: { guides: StudyGuide[] }) {
  return (
    <section className="detail">
      <h1>Study guide</h1>
      <p>One page for each plant area. Text is the catalog summary and the equipment rows for that area.</p>
      <ul className="area-list">
        {guides.map((guide) => (
          <li key={guide.areaId}>
            <Button
              href={`#/train/study/${guide.areaId}`}
              label={guide.name}
              size="lg"
              variant="secondary"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function StudyScreen({ guides, id }: { guides: StudyGuide[]; id: string }) {
  const guide = guides.find((item) => item.areaId === id);
  if (!guide) {
    return (
      <section className="detail">
        <h1>Area not in the catalog</h1>
        <Button href="#/train/study" label="Back to study guide" size="lg" variant="secondary" />
      </section>
    );
  }
  return (
    <section className="detail">
      <h1>
        {guide.name} <ConfidenceBadge confidence={guide.nameConfidence} />
      </h1>
      <p className="cite">Source {guide.nameSource}</p>
      <p>{guide.summary}</p>
      <p className="cite">
        Source {guide.summarySource} <ConfidenceBadge confidence={guide.summaryConfidence} />
      </p>
      {guide.summaryDoubt ? <p className="cite">{guide.summaryDoubt}</p> : null}
      <h2>Equipment</h2>
      {guide.equipment.length === 0 ? (
        <p>No equipment row uses this area id.</p>
      ) : (
        <ul className="fact-list">
          {guide.equipment.map((item) => (
            <li key={item.id} className="fact">
              <span className="fact-label">
                {item.name} <ConfidenceBadge confidence={item.confidence} />
              </span>
              <span className="cite">Source {item.source}</span>
              <span>
                Count {item.count} <ConfidenceBadge confidence={item.countConfidence} />
              </span>
              <span className="cite">Source {item.countSource}</span>
              <span>
                {item.description} <ConfidenceBadge confidence={item.descriptionConfidence} />
              </span>
              <span className="cite">Source {item.descriptionSource}</span>
              <span>
                {item.keyData} <ConfidenceBadge confidence={item.keyDataConfidence} />
              </span>
              <span className="cite">Source {item.keyDataSource}</span>
            </li>
          ))}
        </ul>
      )}
      {guide.drawing.length > 0 ? (
        <>
          <h2>HTST #4 drawing rows</h2>
          <ul className="fact-list">
            {guide.drawing.map((row) => (
              <li key={row.id} className="fact">
                <span className="fact-label">{row.tag}</span>
                <span>
                  {row.name} <ConfidenceBadge confidence={row.confidence} />
                </span>
                <span className="cite">
                  {row.stage}. Source {row.source}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

const CONFIDENCE_RANK: Record<Confidence, number> = { high: 0, medium: 1, low: 2, inferred: 3 };

function erratumConfidence(row: ReturnType<typeof listErrata>[number]): Confidence {
  const levels = [
    row.severityConfidence,
    row.documentConfidence,
    row.locationConfidence,
    row.findingConfidence,
    row.correctionConfidence,
  ];
  return levels.reduce((current, level) => (CONFIDENCE_RANK[level] > CONFIDENCE_RANK[current] ? level : current));
}

function ErrataScreen({ rows }: { rows: ReturnType<typeof listErrata> }) {
  const [severity, setSeverity] = useState<"all" | "high" | "medium" | "low">("all");
  const shown = severity === "all" ? rows : rows.filter((row) => row.severity === severity);
  return (
    <section className="detail">
      <h1>Document discrepancies</h1>
      <p>{rows.length} errata. A correction is a suggestion, not an as-built value.</p>
      <div className="severity-filters" role="group" aria-label="Severity">
        {(["all", "high", "medium", "low"] as const).map((level) => (
          <Button
            key={level}
            type="button"
            size="lg"
            variant="secondary"
            label={level === "all" ? "All" : level}
            aria-pressed={severity === level}
            onClick={() => setSeverity(level)}
          />
        ))}
      </div>
      <ul className="fact-list">
        {shown.map((row) => (
          <li key={row.id}>
            <article className="fact">
              <h2>
                {row.id}{" "}
                <span className={row.severity === "high" ? "severity-high" : undefined}>{row.severity}</span>{" "}
                <ConfidenceBadge confidence={erratumConfidence(row)} />
              </h2>
              <p>{row.document}</p>
              <p className="cite">Source {row.documentSource}</p>
              <p>{row.location}</p>
              <p>{row.finding}</p>
              <p className="cite">Source {row.findingSource}</p>
              <p>{row.correction}</p>
              <p className="cite">Source {row.correctionSource}</p>
              {row.correctionDoubt ? <p className="cite">{row.correctionDoubt}</p> : null}
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
