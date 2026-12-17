import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Gift } from "lucide-react";
import Snowfall from "../components/Snowfall";
import Confetti from "../components/Confetti";
import GiftBox from "../components/GiftBox";
import { Spinner } from "../components/ui";
import { StringLights } from "../components/Decorations";
import { decryptPayload, readRevealPayload } from "../utils/encryption";
import { sfx } from "../utils/sound";

export default function Reveal() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [stage, setStage] = useState("wrapped"); // wrapped | unwrapping | revealed
  const [confetti, setConfetti] = useState(0);

  // Decrypt up front to validate the link, but render nothing about the
  // recipient until the button is pressed.
  useEffect(() => {
    let cancelled = false;
    decryptPayload(token)
      .then((raw) => !cancelled && setData(readRevealPayload(raw)))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const unwrap = () => {
    setStage("unwrapping");
    let n = 0;
    const rattle = setInterval(() => {
      sfx.rattle();
      if (++n > 5) clearInterval(rattle);
    }, 200);
    setTimeout(() => {
      sfx.pop();
      sfx.whoosh();
      setStage("revealed");
      setTimeout(() => {
        sfx.reveal();
        setConfetti((c) => c + 1);
      }, 250);
    }, 1400);
  };

  if (error) {
    return (
      <div className="night relative grid min-h-[calc(100dvh-4rem)] place-items-center overflow-hidden px-4 text-center text-cream">
        <Snowfall density={0.5} />
        <div className="relative max-w-md">
          <GiftBox size={130} variant="pine" state="still" glow={false} className="mx-auto" />
          <h1 className="mt-8 text-3xl font-semibold sm:text-4xl">Hmm, this gift's tag fell off</h1>
          <p className="mt-3 text-cream/70">{error}</p>
          <Link to="/" className="btn-gold mt-8">
            Start your own Secret Santa
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="night grid min-h-[calc(100dvh-4rem)] place-items-center">
        <Spinner label="Finding your gift" />
      </div>
    );
  }

  const { team, giver, recipient } = data;

  return (
    <div className="night relative min-h-[calc(100dvh-4rem)] overflow-hidden text-cream">
      <Confetti fireKey={confetti} origin={{ x: 0.5, y: 0.35 }} />
      <Snowfall />
      <StringLights className="absolute inset-x-0 top-0" count={20} />
      <div className="relative mx-auto flex max-w-3xl flex-col items-center px-4 pt-14 pb-20 text-center sm:pt-20">
        <AnimatePresence mode="wait">
          {stage !== "revealed" ? (
            <motion.div key="wrapped" exit={{ opacity: 0, y: -10 }} className="flex flex-col items-center">
              <p className="eyebrow text-gold">
                {team}
                {giver && ` · Hi ${giver}!`}
              </p>
              <h1 className="mt-4 text-4xl leading-tight font-semibold text-balance sm:text-6xl">Someone is waiting for a little Christmas surprise!</h1>
              <p className="mt-4 max-w-md text-cream/70">Your Secret Santa match is wrapped up inside. Make sure nobody's peeking over your shoulder…</p>
            </motion.div>
          ) : (
            <motion.div key="revealed" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <p className="eyebrow text-gold">{team}</p>
              <h1 className="mt-4 text-3xl font-semibold text-balance sm:text-5xl">
                {giver ? `${giver}, you're the Secret Santa for…` : "You're the Secret Santa for…"}
                <span className="sr-only"> {recipient}</span>
              </h1>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-10 grid min-h-[300px] place-items-end">
          <GiftBox size={200} state={stage === "wrapped" ? "idle" : stage === "unwrapping" ? "shaking" : "open"} shake={2}>
            {stage === "revealed" && (
              <div className="rounded-2xl bg-cream px-6 py-3 shadow-glow">
                <p className="font-display text-3xl font-bold whitespace-nowrap text-berry sm:text-4xl">{recipient}</p>
              </div>
            )}
          </GiftBox>
        </div>

        {stage !== "revealed" ? (
          <motion.button
            type="button"
            className="btn-gold mt-10 px-10 py-5 text-lg font-extrabold tracking-wide"
            onClick={unwrap}
            disabled={stage === "unwrapping"}
            animate={stage === "wrapped" ? { scale: [1, 1.05, 1] } : {}}
            transition={{ duration: 1.6, repeat: Infinity }}
          >
            <Gift className="size-5" aria-hidden /> {stage === "unwrapping" ? "UNWRAPPING…" : "UNWRAP YOUR SURPRISE"}
          </motion.button>
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="mt-10 flex flex-col items-center gap-4">
            <p className="text-cream/70">🤫 Shh, it's a secret!</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to="/gifts" className="btn-outline-light">
                <Gift className="size-4" aria-hidden /> Need ideas? Browse gifts
              </Link>
              <Link to="/santa-me" className="btn-outline-light">
                <Camera className="size-4" aria-hidden /> See yourself as Santa
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
