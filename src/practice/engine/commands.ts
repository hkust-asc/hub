import { parseFlags } from "./parser.ts";
import { describe } from "./etymology.ts";
import type { CommandOutput, Event, Shell } from "./shell.ts";
import { basename, HOME, type Entry } from "./vfs.ts";

type Command = (shell: Shell, args: string[], stdin: string, event: Event) => CommandOutput;
const line = (value: string | number): string => `${value}\n`;
const modeLabel = ({ type, mode }: Entry): string => (type === "directory" ? "d" : "-")
  + Array.from({ length: 9 }, (_, bit) => mode & (1 << (8 - bit)) ? "rwx"[bit % 3] : "-").join("");

function requireArgs(args: string[], count: number, usage: string): void {
  if (args.length < count) throw new Error(`usage: ${usage}`);
}

function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const point = char.codePointAt(0)!;
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function readInput(shell: Shell, args: string[], stdin: string, event: Event): string {
  return args.length ? args.map(arg => {
    const path = shell.path(arg);
    const text = shell.vfs.file(path).text;
    event.reads.push(path);
    return text;
  }).join("") : stdin;
}

const environment = (shell: Shell) => Object.entries(shell.env).map(([key, value]) => line(`${key}=${value}`)).join("");
const source: Command = (shell, args) => {
  requireArgs(args, 1, "source file");
  return shell.runFile(shell.vfs.file(shell.path(args[0])).text);
};

export const commands: Record<string, Command> = {
  pwd: shell => line(shell.cwd),
  cd(shell, args) {
    const target = args[0] === "-" ? shell.previous : shell.path(args[0] ?? HOME);
    if (!target) throw new Error("cd: no previous directory");
    shell.vfs.requireDirectory(target);
    [shell.cwd, shell.previous] = [target, shell.cwd];
    return args[0] === "-" ? line(shell.cwd) : "";
  },
  ls(shell, args, _stdin, event) {
    const { flags, operands } = parseFlags(args);
    const label = (path: string) => line(flags.has("l") ? `${modeLabel(shell.vfs.get(path)!)}  ${basename(path)}` : basename(path));
    return (operands.length ? operands : ["."]).map(arg => {
      const path = shell.path(arg);
      if (shell.vfs.get(path)?.type === "file") return label(path);
      const entries = shell.vfs.list(path);
      if (flags.has("a")) {
        shell.revealed.add(path);
        event.revealed.push(path);
      }
      return entries.filter(entry => flags.has("a") || !basename(entry).startsWith(".")).map(label).join("");
    }).join("");
  },
  cat: readInput,
  head: (shell, args, stdin, event) => readInput(shell, args, stdin, event).match(/[^\n]*\n|[^\n]+$/g)?.slice(0, 10).join("") ?? "",
  tail: (shell, args, stdin, event) => readInput(shell, args, stdin, event).match(/[^\n]*\n|[^\n]+$/g)?.slice(-10).join("") ?? "",
  mkdir(shell, args) {
    const { flags, operands } = parseFlags(args);
    requireArgs(operands, 1, "mkdir [-p] directory");
    for (const arg of operands) shell.vfs.mkdir(shell.path(arg), flags.has("p"));
  },
  touch(shell, args) {
    requireArgs(args, 1, "touch file");
    for (const arg of args) if (!shell.vfs.get(shell.path(arg))) shell.vfs.write(shell.path(arg));
  },
  wc(shell, args, stdin, event) {
    const { flags, operands } = parseFlags(args);
    const text = readInput(shell, operands, stdin, event);
    const count = (text.match(/\n/g) ?? []).length;
    return line(flags.has("l") ? count : `${count} ${(text.match(/\S+/g) ?? []).length} ${utf8Length(text)}`);
  },
  grep(shell, args, stdin, event) {
    const { flags, operands } = parseFlags(args);
    requireArgs(operands, 1, "grep [-iv] pattern [file]");
    const [pattern, ...files] = operands;
    const text = readInput(shell, files, stdin, event);
    const normalize = (value: string) => flags.has("i") ? value.toLowerCase() : value;
    const matches = text ? text.replace(/\n$/, "").split("\n").filter(value =>
      normalize(value).includes(normalize(pattern)) !== flags.has("v")) : [];
    if (!matches.length) event.code = 1;
    return matches.map(line).join("");
  },
  mv(shell, args) {
    requireArgs(args, 2, "mv source destination");
    shell.vfs.transfer(shell.path(args[0]), shell.path(args[1]), true);
  },
  cp(shell, args) {
    requireArgs(args, 2, "cp source destination");
    shell.vfs.transfer(shell.path(args[0]), shell.path(args[1]), false);
  },
  echo: (_shell, args) => line(args.join(" ")),
  clear(_shell, _args, _stdin, event) { event.clear = true; },
  man(_shell, args) {
    requireArgs(args, 1, "man command");
    return describe(basename(args[0]), "man");
  },
  tldr(_shell, args) {
    requireArgs(args, 1, "tldr command");
    return describe(basename(args[0]), "tldr");
  },
  env: environment,
  export(shell, args) {
    if (!args.length) return environment(shell);
    for (const arg of args) {
      const assignment = arg.match(/^([a-z_]\w*)=([\s\S]*)$/i);
      if (!assignment) throw new Error("export: expected KEY=VALUE");
      shell.env[assignment[1]] = assignment[2];
    }
  },
  which(shell, args) {
    requireArgs(args, 1, "which command");
    const path = shell.find(args[0]);
    if (!path) throw new Error(`${args[0]}: not found on PATH`);
    return line(path);
  },
  source,
  ".": source,
  ps(shell, args, _stdin, event) {
    event.seenPids = shell.processes.map(proc => proc.pid);
    const full = args.includes("aux");
    return line(full ? "USER     PID  %CPU   MEM    COMMAND" : "PID  %CPU  COMMAND") + shell.processes.map(proc =>
      line(full ? `cadet   ${proc.pid}   ${proc.cpu}%  ${proc.memory} MiB   ${proc.name}` : `${proc.pid}   ${proc.cpu}%   ${proc.name}`)).join("");
  },
  kill(shell, args, _stdin, event) {
    const { flags, operands } = parseFlags(args);
    if ([...flags].some(flag => flag !== "9")) throw new Error("kill: only -9 is supported in addition to the default signal");
    requireArgs(operands, 1, "kill [-9] pid");
    const pid = Number(operands[0]);
    const proc = shell.processes.find(item => item.pid === pid);
    if (!proc) throw new Error(`kill: ${operands[0]}: no such process`);
    shell.processes = shell.processes.filter(item => item !== proc);
    event.killed = pid;
    return line(`Sent ${flags.has("9") ? "SIGKILL" : "SIGTERM"} to ${pid} (${proc.name}).`);
  },
  lscpu: () => [
    "Architecture:             x86_64",
    "CPU(s):                   64",
    "Thread(s) per core:       1",
    "Core(s) per socket:       32",
    "Socket(s):                2",
    "Model name:               Intel(R) Xeon(R) Gold 6448Y (Simulated)",
    "L1d cache:                3 MiB (64 instances, 48 KiB per core)",
    "L1i cache:                2 MiB (64 instances, 32 KiB per core)",
    "L2 cache:                 128 MiB (64 instances, 2 MiB per core)",
    "L3 cache:                 120 MiB (2 instances, 60 MiB per socket)",
    "NUMA node(s):             2",
    "NUMA node0 CPU(s):        0-31",
    "NUMA node1 CPU(s):        32-63",
    "",
  ].join("\n"),
  free: (_shell, args) => parseFlags(args).flags.has("h")
    ? "               total        used        free\nMem:           512Gi        14Gi       498Gi\nSwap:          8.0Gi          0B       8.0Gi\n"
    : "               total        used        free\nMem:       536870912    14680064   522190848\nSwap:        8388608           0     8388608\n",
  chmod(shell, args) {
    requireArgs(args, 2, "chmod mode file");
    const [mode, ...files] = args;
    if (mode !== "+x" && !/^[0-7]{3}$/.test(mode)) throw new Error("chmod: use +x or a three-digit octal mode");
    for (const file of files) {
      const entry = shell.vfs.get(shell.path(file));
      if (!entry) throw new Error(`${file}: does not exist`);
      entry.mode = mode === "+x" ? entry.mode | 0o111 : Number.parseInt(mode, 8);
    }
  },
  rm(shell, args) {
    const { flags, operands } = parseFlags(args);
    if (!flags.has("f")) requireArgs(operands, 1, "rm [-rf] target");
    const paths = operands.map(arg => shell.path(arg));
    if (paths.includes("/")) throw new Error("rm: refusing to remove the simulated root");
    for (const path of paths) shell.vfs.remove(path, { recursive: flags.has("r"), force: flags.has("f") });
  },
};

export const pathCommands = new Set(["ls", "cat", "head", "tail", "mkdir", "touch", "mv", "cp", "rm",
  "chmod", "grep", "wc", "env", "which", "ps", "kill", "lscpu", "free", "man", "tldr", "clear", "echo", "pwd"]);
