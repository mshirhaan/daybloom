// Records the stack trace of any uncaught crash to files/falah-last-crash.txt so the
// app can show it on the next launch (there's no other way to see crashes on a user's phone).
const { withMainApplication } = require('expo/config-plugins');

const MARK = '// falah-crash-log';
const SNIPPET = `
    ${MARK}
    val falahPrevHandler = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { t, e ->
      try {
        java.io.File(filesDir, "falah-last-crash.txt").writeText(
          "Thread: " + t.name + "\\n" + android.util.Log.getStackTraceString(e)
        )
      } catch (_: Throwable) {}
      falahPrevHandler?.uncaughtException(t, e)
    }
`;

module.exports = function withCrashLog(config) {
  return withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes(MARK)) {
      src = src.replace(/(override fun onCreate\(\) \{\s*\n\s*super\.onCreate\(\)\s*\n)/, `$1${SNIPPET}`);
      if (!src.includes(MARK)) throw new Error('withCrashLog: could not find onCreate in MainApplication');
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
