module.exports = config => config.set({
  frameworks: ['jasmine'],
  plugins: [require('karma-jasmine'), require('karma-chrome-launcher')],
  browsers: ['ChromeHeadlessCI'],
  customLaunchers: { ChromeHeadlessCI: { base: 'ChromeHeadless', flags: ['--no-sandbox', '--disable-dev-shm-usage'] } },
  reporters: ['progress'], singleRun: true, browserNoActivityTimeout: 60000,
});
