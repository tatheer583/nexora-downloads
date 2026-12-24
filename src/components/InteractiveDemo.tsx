import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Play, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';

interface Stage {
  id: number;
  role: string;
  title: string;
  detail: string;
  output: string;
  needsApproval?: boolean;
}

const DEMO_STAGES: Stage[] = [
  {
    id: 0,
    role: 'Owner',
    title: 'Instruction Received',
    detail: 'Owner sets objective in local Nexora AI Desktop workspace.',
    output: 'Objective: Prepare website & booking proposal for an international hospitality lead.',
  },
  {
    id: 1,
    role: 'AI Manager',
    title: 'Task Decomposed & Routed',
    detail: 'Assigns steps across inactive-by-default roles with strict token & cost budgets.',
    output: 'Assigned: Researcher → Developer → QA → Owner Approval Gate (Zero Auto-Send).',
  },
  {
    id: 2,
    role: 'Researcher',
    title: 'Evidence & Eligibility Verified',
    detail: 'Separates posted open opportunities from speculative prospects and rejects closed notices.',
    output: '1 eligible open project · 1 separate prospect · 1 closed notice rejected · 0 emails sent.',
  },
  {
    id: 3,
    role: 'Developer',
    title: 'Architecture & Milestone Plan',
    detail: 'Drafts implementation scope, timeline, and fixed-milestone estimate from company profile.',
    output: '3 milestones drafted · $0.00 unapproved paid API calls · SHA-256 checkpoint stored.',
  },
  {
    id: 4,
    role: 'QA Engineer',
    title: 'Quality & Security Gate',
    detail: 'Verifies draft matches latest evidence version and strips unverified claims.',
    output: 'QC Passed · Version v1 hash bound · Escalated to Owner Approval Gate.',
  },
  {
    id: 5,
    role: 'Human Approval',
    title: 'Owner Decision Required',
    detail: 'Nexora pauses automatically. External sending is blocked until the owner approves v1.',
    output: 'Waiting for owner approval (Approve unlocks manual copy/export ONLY).',
    needsApproval: true,
  },
  {
    id: 6,
    role: 'Completed',
    title: 'Approved for Manual Export',
    detail: 'Owner approval recorded in immutable SQLite audit log; editing invalidates prior approval.',
    output: 'Proposal v1 approved (Manual Copy/Export unlocked) · External auto-messages sent: 0.',
  },
];

export const InteractiveDemoSection: React.FC = () => {
  const [step, setStep] = useState<number>(0);
  const [approved, setApproved] = useState(false);

  const current = DEMO_STAGES[step];

  const handleNext = () => {
    if (step === 5 && !approved) return;
    if (step < DEMO_STAGES.length - 1) setStep((s) => s + 1);
  };

  const handleApprove = () => {
    setApproved(true);
    setStep(6);
  };

  const handleReset = () => {
    setApproved(false);
    setStep(0);
  };

  return (
    <section id="demo" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 border-b border-white/[0.08] lazy-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">Interactive Workflow</span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1 text-white">
            Human-in-the-Loop Execution
          </h2>
          <p className="text-neutral-400 mt-2 max-w-2xl text-sm sm:text-base">
            Step through how Nexora routes work across roles and pauses automatically before anything leaves your computer.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
          <ShieldAlert className="w-3.5 h-3.5" />
          DEMONSTRATION DATA (Browser Simulator)
        </span>
      </div>

      <div className="rounded-2xl p-6 sm:p-8 studio-card">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-6">
          {DEMO_STAGES.map((st) => {
            const done = st.id < step || (st.id === 6 && approved);
            const active = st.id === step;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  if (st.id <= 5 || approved) setStep(st.id);
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-white text-black border-white font-semibold'
                    : done
                      ? 'bg-[#141416] text-emerald-400 border-emerald-500/40'
                      : 'bg-black text-neutral-400 border-white/[0.08] hover:border-white/25'
                }`}
              >
                <div className="text-[10px] font-mono opacity-75">0{st.id + 1}</div>
                <div className="text-xs font-semibold truncate mt-0.5">{st.role}</div>
              </button>
            );
          })}
        </div>

        <div className="p-5 rounded-xl bg-black border border-white/[0.1] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-mono text-neutral-400 uppercase">{current.role}</span>
              <h3 className="text-lg font-bold text-white">{current.title}</h3>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono border border-white/[0.12] bg-[#0d0d0d] text-neutral-300">
              Stage {step + 1} / {DEMO_STAGES.length}
            </span>
          </div>
          <p className="text-sm text-neutral-300">{current.detail}</p>
          <div className="p-3.5 rounded-lg bg-[#0a0a0a] border border-white/[0.08] font-mono text-xs text-emerald-400">
            &gt; {current.output}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {current.needsApproval && !approved ? (
              <button
                type="button"
                onClick={handleApprove}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-white text-black hover:bg-neutral-200 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Approve Proposal v1 (Manual Export Only)
              </button>
            ) : step < DEMO_STAGES.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-white text-black hover:bg-neutral-200 transition cursor-pointer"
              >
                {step === 0 ? <Play className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                {step === 0 ? 'Start Simulation' : 'Next Stage'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Workflow Complete — Zero Unapproved Actions
              </span>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-mono border border-white/[0.14] bg-[#0d0d0d] text-neutral-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
