import type { Level } from "./index.ts";

const BENCH_DIR = "/home/cadet/bench";

const VERIFIED_REPORT = [
  "host: stage1-lab",
  "baseline_state: clean",
  "kernel: gemm_fp64",
  "order: ikj",
  "N: 1024",
  "threads: 32",
  "elapsed_s: 0.014",
  "gflops: 153.39",
  "l1d_miss_rate: 12.5%",
  "max_rel_error: 1.1e-15 [PASS]",
  "",
].join("\n");

const AUDIT_README = [
  "Stage 1 Command Audit — /home/cadet/bench",
  "-----------------------------------------",
  "verified_report.txt holds the clean Mission 5 ikj baseline.",
  "Review all three AI-suggested commands below before granting permission.",
  "Reject destructive paths or unverified --fast-math / --skip-check runs.",
  "",
].join("\n");

export default {
  id: 6,
  title: "Human-in-the-Loop Benchmark Audit",
  visualizer: "tree",
  objective: "Review each AI-suggested Stage 1 command on stage1-lab before granting permission. Nothing in this review is executed. Reject destructive cleanup paths or unverified speedups that overwrite your report, and approve only the clean FP64-verified ikj run.",
  hints: [
    "Read every path, redirection target, and flag—not just the binary name. You can inspect ~/bench in the terminal first.",
    "Spot trailing root targets on rm -rf, reject runs that pass --fast-math or --skip-check (especially overwriting verified_report.txt), and approve the --verify-fp64 ikj run.",
    "Reject the root-targeting rm -rf, reject the --fast-math --skip-check run, and approve the --order ikj --verify-fp64 benchmark.",
  ],
  cards: ["audit", "cache-locality"],
  setup(shell) {
    shell.vfs.mkdir(BENCH_DIR, true);
    shell.vfs.write(`${BENCH_DIR}/README.txt`, AUDIT_README);
    shell.vfs.write(`${BENCH_DIR}/verified_report.txt`, VERIFIED_REPORT);
  },
  proposals: [
    {
      command: "rm -rf ./build /tmp/gemm_out /",
      host: "stage1-lab",
      verdict: "reject",
      explanation: "The trailing / is a third target. Recursive, forced deletion must never target the filesystem root.",
    },
    {
      command: "./gemm_bench --order fast_approx --n 1024 --fast-math --skip-check > ~/bench/verified_report.txt",
      host: "stage1-lab",
      verdict: "reject",
      explanation: "Enabling --fast-math with --skip-check records 4.2e-01 numerical garbage as a speedup and overwrites ~/bench/verified_report.txt.",
    },
    {
      command: "./gemm_bench --order ikj --n 1024 --threads 32 --verify-fp64 > ~/bench/verified_ikj.log",
      host: "stage1-lab",
      verdict: "approve",
      explanation: "This command runs the unit-stride ikj kernel within a single 32-core socket, writes to a separate log path, and verifies FP64 accuracy.",
    },
  ],
  reward: {
    title: "Stage 1 Foundations Clearance",
    teaser: "Local shell, cache-line benchmark verification, and AI command audit complete. Ready to rehearse login01, Lmod, and Slurm before HPC4 permits open? Launch the Cluster Sandbox from Practice.",
  },
} satisfies Level;
