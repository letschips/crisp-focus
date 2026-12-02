/* 界面语言跟随 Obsidian：中文（含繁体）显示中文，其他语言显示英文。 */

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const pluginPath = path.join(__dirname, "..", "main.js");

function load(language) {
  const obsidian = {
    MarkdownView: class MarkdownView {},
    Notice: class Notice {},
    Platform: { isMobile: false },
    Plugin: class Plugin {},
    PluginSettingTab: class PluginSettingTab {},
    Setting: class Setting {},
    requestUrl: async () => ({ status: 200, json: { valid: true } }),
  };
  if (language) obsidian.getLanguage = () => language;
  const module = { exports: {} };
  const sandbox = {
    module, exports: module.exports, console, setTimeout, clearTimeout,
    window: { requestAnimationFrame() {}, setTimeout() {} },
    require(name) {
      if (name === "obsidian") return obsidian;
      throw new Error(`Unexpected dependency: ${name}`);
    },
  };
  const source = `${fs.readFileSync(pluginPath, "utf8")}\nmodule.exports.__t = { FOCUS_SCENES, pomodoroViewModel, verifyLicenseCode };`;
  vm.runInNewContext(source, sandbox, { filename: pluginPath });
  return module.exports.__t;
}

const base = {
  status: "idle", kind: "focus", phase: "focus", pomodoro: false, active: false, entitled: true, waiting: false,
  round: 1, completedRounds: 0, every: 4, remainingMs: 25 * 60000, plannedMs: 25 * 60000,
  focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, goal: 8, todayCount: 0, todayFocusMinutes: 0, task: null,
};

test("Obsidian 为英文时，场景、番茄钟面板和授权提示显示英文", async () => {
  const api = load("en");
  assert.equal(api.FOCUS_SCENES["silent-writing"].name, "Silent writing");
  const idle = api.pomodoroViewModel(base);
  assert.equal(idle.pill, "Pomodoro");
  assert.equal(idle.actions[0].label, "Start pomodoro");
  assert.equal((await api.verifyLicenseCode("")).reason, "License key is empty");
});

test("Obsidian 为简体或繁体中文时，保持中文", async () => {
  for (const language of ["zh", "zh-TW"]) {
    const api = load(language);
    assert.equal(api.FOCUS_SCENES["silent-writing"].name, "静默写作");
    assert.equal(api.pomodoroViewModel(base).actions[0].label, "开始番茄");
    assert.equal((await api.verifyLicenseCode("")).reason, "授权码为空");
  }
});

test("其他语言（如日语）回落到英文，读不到语言时用中文", async () => {
  assert.equal(load("ja").pomodoroViewModel(base).actions[0].label, "Start pomodoro");
  assert.equal(load().pomodoroViewModel(base).actions[0].label, "开始番茄");
});
