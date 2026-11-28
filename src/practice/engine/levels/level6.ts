import type { Level } from "./index.ts";

export default {
  id: 6,
  title: "Human-in-the-Loop Benchmark Audit",
  visualizer: "tree",
  objective: "Review each AI-suggested Stage 1 benchmark command before granting permission. Nothing in this review is executed. Reject destructive paths or unverified speedups, and approve only the clean verified run.",
  hints: [
    "Read every path and flag, not just the binary name. Check both filesystem safety and numerical verification.",
    "Spot trailing root targets on rm -rf, reject benchmark runs that enable --fast-math or --skip-check, and approve the run that verifies against FP64.",
    "Reject the root-targeting rm -rf, reject the --fast-math --skip-check run, and approve the --verify-fp64 ikj benchmark.",
  ],
  cards: ["audit", "cache-locality"],
  proposals: [
    {
      command: "rm -rf ./build /tmp/gemm_out /",
      verdict: "reject",
      explanation: "The trailing / is a third target. Recursive, forced deletion must never target the filesystem root.",
    },
    {
      command: "./gemm_fast --n 1024 --fast-math --skip-check > bench/results.md",
      host: "stage1-bench",
      verdict: "reject",
      explanation: "Skipping the FP64 reference check while enabling unsafe floating-point flags can record silent numerical garbage as a speedup.",
    },
    {
      command: "./build/gemm_ikj --n 1024 --verify-fp64 > bench/verified_ikj.log",
      verdict: "approve",
      explanation: "This command runs the unit-stride ikj build in a clean output path and verifies elementwise accuracy against an FP64 reference.",
    },
  ],
  reward: {
    title: "Stage 1 Foundations Clearance",
    teaser: "Local shell, cache-line telemetry, and benchmark audit complete. Ready to rehearse login01, Lmod, and Slurm before HPC4 permits open? Launch the Cluster Sandbox from Practice.",
  },
} satisfies Level;
