import { Sparkles, RefreshCw, Loader2, AlertTriangle } from "lucide-react";
import { Button, Card, CardBody, CardHeader, SeverityBadge } from "../common";
import { formatDate, timeAgo } from "../../utils/format";

export default function AiAnalysisCard({ incident, canRun, running, onRun }) {
  const { aiStatus, aiAnalysis: a } = incident;
  const pending = aiStatus === "PENDING" || running;
  const hasResult = Boolean(a?.summary);

  const action = canRun && (
    <Button size="sm" variant="secondary" icon={hasResult ? RefreshCw : Sparkles} onClick={onRun} disabled={pending}>
      {hasResult ? "Run again" : "Run analysis"}
    </Button>
  );

  return (
    <Card>
      <CardHeader title="AI analysis" subtitle="Hypotheses to verify, not conclusions" action={action} />
      <CardBody>
        {pending && (
          <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" /> Analysing the alerts for this incident. This usually takes a few seconds.
          </p>
        )}

        {!pending && aiStatus === "FAILED" && (
          <p className="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>The last analysis failed{incident.aiError ? `: ${incident.aiError}` : ""}.{hasResult ? " Showing the previous result." : ""}</span>
          </p>
        )}

        {!pending && !hasResult && aiStatus !== "FAILED" && (
          <p className="text-sm text-slate-500">No analysis yet.{canRun ? " Run one to get probable causes and suggested next steps." : ""}</p>
        )}

        {hasResult && !pending && (
          <div className="space-y-5">
            <p className="text-[15px] leading-relaxed text-ink">{a.summary}</p>

            <div>
              <h3 className="text-sm font-semibold text-slate-800">Probable causes</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700 marker:text-slate-400">
                {a.probableCauses.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-800">Suggested next steps</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-700 marker:text-slate-400">
                {a.recommendations.map((r, i) => <li key={i}>{r}</li>)}
              </ol>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4 text-xs text-slate-500">
              <span className="flex items-center gap-2">
                Confidence
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`Confidence ${Math.round(a.confidence * 100)} percent`}>
                  <span className="block h-full bg-indigo-500" style={{ width: `${Math.round(a.confidence * 100)}%` }} />
                </span>
                {Math.round(a.confidence * 100)}%
              </span>
              {a.suggestedSeverity && a.suggestedSeverity !== incident.severity && (
                <span className="flex items-center gap-1.5">AI suggests <SeverityBadge value={a.suggestedSeverity} /> (advisory, severity unchanged)</span>
              )}
              <span title={formatDate(a.generatedAt)}>
                {a.model === "seed-data" ? "Sample data" : a.model} · {timeAgo(a.generatedAt)}
              </span>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
