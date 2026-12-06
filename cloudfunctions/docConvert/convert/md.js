const { marked } = require('marked')
const TurndownService = require('turndown')

marked.setOptions({ gfm: true, breaks: false })

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
})

function mdToHtml(md) {
  return marked.parse(String(md || ''))
}

function htmlToMd(html) {
  return turndown.turndown(String(html || ''))
}

module.exports = { mdToHtml, htmlToMd }
