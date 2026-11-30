const http = require('http')
const { WebSocketServer } = require('y-websocket')
const { LeveldbPersistence } = require('y-leveldb')

const persistence = new LeveldbPersistence('/var/www/html/letters_together/yjs-database')

const server = http.createServer()

new WebSocketServer({
  server,
  persistence
})

server.listen(3016, () => {
  console.log('Yjs WS running on 3016')
})