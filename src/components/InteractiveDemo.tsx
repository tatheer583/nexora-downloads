import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Cpu, Play, RotateCcw, ShieldCheck } from 'lucide-react';

interface DemoStep {
  id: string;
  stage: string;
  agent: string;
  model: string;
  tool: string;
  host: string;
  demoTokens: number | null;
  summary: string;
  needsApproval?: boolean;
}

const DEMO_STEPS: DemoStep[] = [
  {
    id: 'owner',
    stage: '1. Owner Instruction',
    agent: 'Workspace Owner',
    model: 'Human Input',
    tool: 'Nexora Chat Desk',
    host: 'Local Desktop',
    demoTokens: null,
    summary: '"Audit our demo booking workflow, fix the mobile form validation, run tests, and wait for my approval before exporting."',
  },
  {
    id: 'manager',
    stage: '2. AI Manager',
    agent: 'Company Manager',
    model: 'Gemini Neon (via T3 MCP)',
    tool: 'automation.orchestrate',
    host: 'T3 Code Host',
    demoTokens: 420,
    summary: 'Validated single execution route, confirmed daily budget reservation, and delegated scoped tasks with explicit tool limits.',
  },
  {
    id: 'research',
    stage: '3. Research Agent',
    agent: 'Opportunity Researcher',
    model: 'Gemini Neon (via T3 MCP)',
    tool: 'research.verify_evidence',
    host: 'Local Desktop / Scoped Memory',
    demoTokens: 860,
    summary: 'Verified requirements against synthetic demo spec, flagged 2 edge cases (zero guests & invalid date), and attached source citations.',
  },
  {
    id: 'dev',
    stage: '4. Development Agent',
    agent: 'Software Developer',
    model: 'Gemini Neon (via Antigravity ACP)',
    tool: 'dev.patch_proposal',
    host: 'Isolated Project Workspace',
    demoTokens: 1480,
    summary: 'Prepared a reviewable 28-line diff adding schema validation and accessible error states without touching production.',
  },
  {
    id: 'qa',
    stage: '5. Testing Agent',
    agent: 'QA Engineer',
    model: 'Offline Deterministic Runner',
    tool: 'qa.verify_evidence',
    host: 'Local Desktop Sandbox',
    demoTokens: null,
    summary: 'Executed 6 synthetic unit checks and responsive 1366x768 layout assertions — 6/6 passed, zero console errors.',
  },
  {
    id: 'approval',
    stage: '6. Human Approval',
    agent: 'Owner Approval Gate',
    model: 'Owner-Only Decision',
    tool: 'approvals.approve (v1)',
    host: 'Local Desktop',
    demoTokens: null,
    needsApproval: true,
    summary: 'Paused for owner review beside evidence and diff. Editing invalidates approval; approving unlocks manual copy/export only.',
  },
  {
    id: 'done',
    stage: '7. Completed Task',
    agent: 'Delivery Workspace',
    model: 'Audit Logged',
    tool: 'SQLite Checkpoint & Export',
    host: 'Local SQLite',
    demoTokens: null,
    summary: 'Immutable v1 approval recorded, patch ready for manual export, usage logged separately — 0 external messages sent.',
  },
];

export const InteractiveDemoSection: React.FC = () => {
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [approved, setApproved] = useState<boolean>(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= 5) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => {
      const next = stepIdx + 1;
      setStepIdx(next);
      setSelectedIdx(next);
    }, 950);
    return () => clearTimeout(t);
  }, [playing, stepIdx]);

  const handleStart = () => {
    setApproved(false);
    setStepIdx(0);
    setSelectedIdx(0);
    setPlaying(true);
  };

  const handleApprove = () => {
    setApproved(true);
    setStepIdx(6);
    setSelectedIdx(6);
    setPlaying(false);
  };

  const handleReset = () => {
    setPlaying(false);
    setApproved(false);
    setStepIdx(0);
    setSelectedIdx(0);
  };

  const totalDemoTokens = DEMO_STEPS.slice(0, stepIdx + 1).reduce((s, x) => s + (x.demoTokens ?? 0), 0);
  const progressPct = Math.round(((approved ? 7 : stepIdx + 1) / DEMO_STEPS.length) * 100);
  const activeStep = DEMO_STEPS[selectedIdx];

  return (
    <section id="demo" className="py-20 border-t border-purple-300/10 bg-[#0d0a1a]/60">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-orange-300">Interactive Simulation</span>
            <h2 className="text-3xl sm:text-4xl font-bold mt-1 text-white">Explore Nexora Before You Download</h2>
            <p className="text-purple-200/75 mt-2 max-w-2xl">
              Step through a simulated multi-agent workflow from Owner Instruction through Human Approval and inspect which agent, model, tool, and host handled each step.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#d8b4fe] via-[#f9a8d4] to-[#fb923c] text-[#0a0814] hover:brightness-110 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Run Simulated Workflow
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm glass-panel text-purple-100 hover:border-purple-300/50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
        </div>

        {/* Explicit Demo Data Disclosure */}
        <div className="mb-6 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs font-mono text-amber-200 flex items-center justify-between flex-wrap gap-2">
          <span>DEMONSTRATION DATA ONLY — All agents, token figures, and outputs below are simulated browser examples. Zero real client records or credentials are exposed.</span>
          <span>Progress: {progressPct}% · Example Tokens: {totalDemoTokens.toLocaleString('en-US')}</span>
        </div>

        {/* Progress Bar */}
        <div className="h-2 rounded-full bg-[#19132e] overflow-hidden mb-6">
          <motion.div
            className="h-full bg-gradient-to-r from-purple-400 via-pink-400 to-orange-400"
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.35 }}
          />
        </div>

        {/* Connected 7-Stage Pipeline */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-7 gap-2.5 mb-6">
          {DEMO_STEPS.map((st, idx) => {
            const done = idx < stepIdx || (idx === 6 && approved) || (idx === 5 && approved);
            const waiting = idx === 5 && stepIdx === 5 && !approved;
            const current = idx === stepIdx && !waiting && !done;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  selectedIdx === idx
                    ? 'bg-[#1f163b] border-orange-400/70'
                    : done
                      ? 'bg-emerald-950/25 border-emerald-400/30'
                      : waiting
                        ? 'bg-amber-950/30 border-amber-400/50'
                        : 'glass-panel opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-purple-300/75">STEP {idx + 1}</span>
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : waiting ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  ) : current ? (
                    <Clock className="w-3.5 h-3.5 text-orange-300 animate-spin" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-purple-400/40" />
                  )}
                </div>
                <div className="font-semibold text-xs text-white leading-snug">{st.stage.replace(/^\d+\.\s*/, '')}</div>
                <div className="text-[11px] text-purple-200/70 mt-1 truncate">{st.agent}</div>
                <div className="text-[10px] font-mono text-purple-300/60 mt-1">
                  {st.demoTokens != null ? `${st.demoTokens} tok (demo)` : '0 LLM tok'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Step Inspector + Interactive Human Approval Action */}
        <div className="rounded-2xl p-6 glass-panel grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-white">{activeStep.stage}</h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-purple-500/20 text-purple-100 border border-purple-400/30">
                {activeStep.agent}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-white/5 text-orange-200 border border-white/15">
                <Cpu className="w-3 h-3" />
                {activeStep.host}
              </span>
            </div>
            <p className="text-sm text-purple-100/90 leading-relaxed">{activeStep.summary}</p>
            <div className="flex flex-wrap gap-4 text-xs font-mono text-purple-200/75">
              <span>Model: <strong className="text-white">{activeStep.model}</strong></span>
              <span>Tool: <strong className="text-emerald-300">{activeStep.tool}</strong></span>
              <span>Simulated Tokens: <strong className="text-orange-200">{activeStep.demoTokens ?? 'Unmetered / 0'}</strong></span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-2.5 p-4 rounded-xl bg-[#0a0814]/80 border border-purple-300/15">
            {stepIdx === 5 && !approved ? (
              <>
                <div className="text-xs font-mono text-amber-200">WAITING FOR OWNER APPROVAL</div>
                <p className="text-xs text-purple-200/80">
                  Review the simulated diff & test evidence. Clicking approve unlocks manual export only (0 external messages).
                </p>
                <button
                  type="button"
                  onClick={handleApprove}
                  className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm bg-emerald-400 text-[#06211c] hover:bg-emerald-300 transition cursor-pointer"
                >
                  Approve v1 (Manual Export Only)
                </button>
              </>
            ) : approved ? (
              <>
                <div className="text-xs font-mono text-emerald-300">COMPLETED · OWNER APPROVED v1</div>
                <p className="text-xs text-purple-200/80">
                  Workflow finished cleanly with immutable approval audit, {totalDemoTokens.toLocaleString('en-US')} simulated tokens logged, and 0 external messages sent.
                </p>
              </>
            ) : (
              <>
                <div className="text-xs font-mono text-purple-300">WORKFLOW STATUS</div>
                <p className="text-xs text-purple-200/80">
                  Click <strong>Run Simulated Workflow</strong> to watch steps 1–6 run automatically and pause at the Owner Approval Gate.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
