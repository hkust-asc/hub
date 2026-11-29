import type { Level } from "./index.ts";

const BENCH_DIR = "/home/cadet/bench";
const SUBMISSION = `${BENCH_DIR}/submission.log`;

const IJK_LOG = [
  "kernel: gemm_fp64",
  "order: ijk",
  "N: 1024",
  "elapsed_s: 1.840",
  "gflops: 1.17",
  "max_rel_error: 0.0e+00 [PASS]",
  "",
].join("\n");

const IKJ_LOG = [
  "kernel: gemm_fp64",
  "order: ikj",
  "N: 1024",
  "elapsed_s: 0.268",
  "gflops: 8.01",
  "max_rel_error: 1.1e-15 [PASS]",
  "",
].join("\n");

const FAST_LOG = [
  "kernel: gemm_fp64",
  "order: fast_approx",
  "N: 1024",
  "elapsed_s: 0.004",
  "gflops: 536.90",
  "max_rel_error: 4.2e-01 [FAIL]",
  "",
].join("\n");

export default {
  id: 5,
  title: "Triage & Verify the Speedup Claim",
  visualizer: "tree",
  objective: "Inspect stage1-lab's CPU/cache and memory envelope, stop a runaway 256-thread job that is polluting timings, expose why the 0.004 s candidate fails accuracy, and produce an FP64-verified ikj benchmark report.",
  hints: [
    "Start with lscpu to see socket, core, and L1d–L3 cache sizes, then list ~/bench with ls ~/bench.",
    "Read ~/bench/fast_unverified.log and ~/bench/ikj_reordered.log with cat or grep. A fast wall-time does not count if max_rel_error fails.",
    "Run lscpu, inspect both logs with cat ~/bench/fast_unverified.log and cat ~/bench/ikj_reordered.log, then copy the verified speedup with cp ~/bench/ikj_reordered.log ~/bench/submission.log.",
  ],
  cards: ["hardware", "cache-locality"],
  setup(shell) {
    shell.vfs.mkdir(BENCH_DIR, true);
    shell.vfs.write(`${BENCH_DIR}/ijk_baseline.log`, IJK_LOG);
    shell.vfs.write(`${BENCH_DIR}/ikj_reordered.log`, IKJ_LOG);
    shell.vfs.write(`${BENCH_DIR}/fast_unverified.log`, FAST_LOG);
  },
  observe({ shell, state, event, report }) {
    if (event.name === "lscpu") state.hardware = true;
    if (event.reads.includes(`${BENCH_DIR}/fast_unverified.log`)) state.checkedFast = true;
    if (event.reads.includes(`${BENCH_DIR}/ikj_reordered.log`)) state.checkedIkj = true;

    const staged = shell.vfs.get(SUBMISSION);
    if (staged?.type !== "file") return false;

    const touchedSubmission = event.name === "cp" || event.name === "mv"
      || event.writes.some(write => write.path === SUBMISSION);

    if (staged.text === FAST_LOG) {
      if (touchedSubmission) {
        report("Mission 05: fast_unverified.log failed the FP64 reference check (max_rel_error: 4.2e-01). Stage the fastest run that passes verification.");
      }
      return false;
    }
    if (staged.text === IJK_LOG) {
      if (touchedSubmission) {
        report("Mission 05: ijk_baseline.log passes verification, but a 6.8x faster verified loop order is in ~/bench. Compare all three logs.");
      }
      return false;
    }
    if (staged.text !== IKJ_LOG) {
      if (touchedSubmission) {
        report("Mission 05: Copy the complete verified benchmark log unchanged to ~/bench/submission.log.");
      }
      return false;
    }

    if (state.hardware !== true) {
      report("Mission 05: Inspect the CPU and cache hierarchy with lscpu before completing your benchmark check.");
      return false;
    }
    if (state.checkedFast !== true || state.checkedIkj !== true) {
      report("Mission 05: Read both ~/bench/fast_unverified.log and ~/bench/ikj_reordered.log with cat or grep so you can verify why the 0.004 s run was rejected.");
      return false;
    }
    return true;
  },
} satisfies Level;
