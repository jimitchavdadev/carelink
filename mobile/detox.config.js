module.exports = {
  testRunner: {
    args: { $0: 'jest', config: 'e2e/jest.config.js', _: ['e2e'] },
    jest: { setupTimeout: 120000 },
  },
  apps: {
    'android.debug': {
      type: 'android.apk',
      binaryPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
      build: 'cd android && ./gradlew assembleDebug assembleAndroidTest -DtestBuildType=debug',
    },
  },
  devices: {
    emulator: { type: 'android.emulator', device: { avdName: 'Pixel_7_API_34' } },
  },
  configurations: {
    'android.emu.debug': { device: 'emulator', app: 'android.debug' },
  },
};
