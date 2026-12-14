import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Copy, Download, FileText, Info, Lock, Send, Share2 } from "lucide-react";
import { EmptyState, Spinner } from "../components/ui";
import { linkKeyOf, teamName, useEvent } from "../context/EventContext";
import { useToast } from "../context/AppContext";
import { buildRevealPayload, encryptPayload } from "../utils/encryption";
import { appUrl, canNativeShare, copyText, downloadText, nativeShare, revealMessage, slugify, toCsv, whatsappUrl } from "../utils/sharing";

export default function ShareLinks() {
  const { event, updateEvent } = useEvent();
  const toast = useToast();
  const [generating, setGenerating] = useState(false);
  const [failed, setFailed] = useState(false);

  const currentKey = event?.assignments ? linkKeyOf(event) : null;
  const linksReady = Boolean(event?.assignments && event.linkKey === currentKey && Object.keys(event.links ?? {}).length === event.participants.length);

  // Encrypt one link per participant. Links are cached in the event so they
  // stay stable; they are regenerated only when something inside them changes.
  useEffect(() => {
    if (!event?.assignments || linksReady || generating) return;
    let cancelled = false;
    setGenerating(true);
    (async () => {
      try {
        const byId = Object.fromEntries(event.participants.map((p) => [p.id, p]));
        const entries = await Promise.all(
          event.participants.map(async (giver) => {
            const token = await encryptPayload(buildRevealPayload(teamName(event), giver, byId[event.assignments[giver.id]]));
            return [giver.id, token];
          })
        );
        if (!cancelled) updateEvent({ links: Object.fromEntries(entries), linkKey: currentKey });
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setGenerating(false);
      }
    })();
    return () => {
      cancelled = true;
      setGenerating(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, linksReady]);

  if (!event?.assignments) {
    return (
      <div className="paper">
        <EmptyState
          title={event ? "Draw names first" : "No Secret Santa yet"}
          action={
            <Link to={event ? "/draw" : "/create"} className="btn-primary">
              {event ? "Go to the draw" : "Add names"}
            </Link>
          }
        >
          {event ? "Private reveal links are created from the draw. Head to the draw page and the names will be matched automatically." : "Add your team's names first, then you can send everyone their own private reveal link."}
        </EmptyState>
      </div>
    );
  }

  const urlFor = (id) => appUrl(`/reveal/${event.links[id]}`);

  const copy = async (text, message) => {
    toast((await copyText(text)) ? message : "Couldn't copy. Long-press to copy instead");
  };

  const exportCsv = () => {
    const rows = [["Participant", "Private reveal link"], ...event.participants.map((p) => [p.name, urlFor(p.id)])];
    downloadText(`${slugify(teamName(event))}-reveal-links.csv`, toCsv(rows), "text/csv");
    toast("Downloaded reveal links (CSV)");
  };

  const exportText = () => {
    const text = event.participants.map((p) => `${p.name}\n${urlFor(p.id)}\n`).join("\n");
    downloadText(`${slugify(teamName(event))}-reveal-links.txt`, `${teamName(event)}: private Secret Santa links\nSend each person ONLY their own link.\n\n${text}`);
    toast("Downloaded reveal links (text)");
  };

  return (
    <div className="paper pb-20">
      <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6 sm:pt-14">
        <p className="eyebrow text-berry">{teamName(event)}</p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">Send private reveal links</h1>
        <p className="mt-3 max-w-2xl text-pine/70">
          Can't all be in the same room? Send each person their own link. When they open it, they unwrap a gift to discover who they're buying for.
        </p>

        <div className="mt-6 flex gap-3 rounded-3xl bg-pine p-5 text-sm text-cream/85">
          <Lock className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden />
          <p>
            Each link contains <strong className="text-cream">only that person's match</strong>, encrypted inside the link. Anyone holding a link can open it, so send each one privately and don't open others' links unless you want to see their match.
          </p>
        </div>

        {/* Individual links */}
        <section className="mt-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-2xl font-semibold">Everyone's private link</h2>
            {linksReady && (
              <div className="flex gap-2">
                <button type="button" className="btn-outline btn-sm" onClick={exportCsv}>
                  <Download className="size-4" aria-hidden /> CSV
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={exportText}>
                  <FileText className="size-4" aria-hidden /> Text
                </button>
              </div>
            )}
          </div>

          {failed ? (
            <p role="alert" className="mt-6 rounded-3xl bg-berry/10 p-5 text-berry">
              Your browser couldn't create encrypted links. Try a recent version of Chrome, Safari, Firefox or Edge, opened over https.
            </p>
          ) : !linksReady ? (
            <div className="night mt-6 grid place-items-center rounded-3xl py-16">
              <Spinner label="Wrapping each link" />
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {event.participants.map((p, i) => {
                const url = urlFor(p.id);
                const message = revealMessage(teamName(event), p.name, url);
                return (
                  <motion.li key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }} className="flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-soft sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        For {p.name}
                        {event.drawn[p.id] && <span className="ml-2 rounded-full bg-pine/8 px-2 py-0.5 text-xs font-semibold text-pine/70">already picked in person</span>}
                      </p>
                      <p className="truncate font-mono text-xs text-pine/45">{url}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button type="button" className="btn-outline btn-sm flex-1 sm:flex-none" onClick={() => copy(message, `Copied ${p.name}'s link`)}>
                        <Copy className="size-4" aria-hidden /> Copy
                      </button>
                      <a className="btn-outline btn-sm flex-1 sm:flex-none" href={whatsappUrl(message)} target="_blank" rel="noreferrer noopener" aria-label={`Send ${p.name}'s link on WhatsApp`}>
                        <Send className="size-4" aria-hidden /> WhatsApp
                      </a>
                      {canNativeShare() && (
                        <button type="button" className="btn-outline btn-sm px-3" onClick={() => nativeShare({ title: `${teamName(event)}: Secret Santa`, text: revealMessage(teamName(event), p.name, "").trim(), url })} aria-label={`Share ${p.name}'s link`}>
                          <Share2 className="size-4" aria-hidden />
                        </button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}
          <p className="mt-6 flex gap-2 text-sm text-pine/60">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            The exported file holds every link, so whoever opens it can see the whole draw. Keep it to yourself. If you add, remove or rename people, links are re-created and the old ones stop matching.
          </p>
        </section>
      </div>
    </div>
  );
}
