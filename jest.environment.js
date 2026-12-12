const JSDOMEnvironment = require('@jest/environment-jsdom-abstract').default
const jsdom = require('jsdom')

module.exports = class extends JSDOMEnvironment {
  constructor(config, context) {
    super(config, context, jsdom)
  }
}
