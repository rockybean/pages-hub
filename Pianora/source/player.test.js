import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enqueue, nextTrack, due, mediaGain } from './player.js'
const base = { id: 'c', ids: ['a', 'b', 'c'], mode: '顺序播放' }
test('队列调整保留原数组，指定下一首只使用尚在队列的曲目', () => {
  assert.deepEqual(enqueue(base.ids, 'a', 'b', true), ['b', 'a', 'c'])
  assert.deepEqual(enqueue(base.ids, 'd', 'b'), ['a', 'b', 'c', 'd'])
  assert.equal(nextTrack({ ...base, priority: 'a' }, 1, true), 'a')
  assert.equal(nextTrack({ ...base, priority: 'missing' }, 1, true), undefined)
  assert.equal(nextTrack({ ...base, ids: [] }, 1), undefined)
})
test('手动切歌、播完停止、顺序结束、随机不连续重复与两种循环', () => {
  assert.equal(nextTrack(base, 1, true), undefined)
  assert.equal(nextTrack(base, 1), 'a')
  assert.equal(nextTrack(base, -1), 'b')
  assert.equal(nextTrack({ ...base, mode: '单曲循环' }, 1, true), 'c')
  assert.equal(nextTrack({ ...base, mode: '列表循环' }, 1, true), 'a')
  assert.equal(
    nextTrack({ ...base, mode: '播完停止', id: 'b' }, 1, true),
    undefined,
  )
  for (const id of base.ids)
    for (const x of [0, 0.5, 0.99999])
      assert.notEqual(
        nextTrack({ ...base, id, mode: '随机播放' }, 1, true, () => x),
        id,
      )
})
test('定时以绝对截止时间为准，本曲结束与清空定时独立', () => {
  assert.equal(due(60000, 59999, true), false)
  assert.equal(due(60000, 60000), true)
  assert.equal(due(60000, 600000), true)
  assert.equal(due(null, 600000, true), false)
  assert.equal(due('end', 600000), false)
  assert.equal(due('end', 1000, true), true)
})
test('原生媒体只合并一次主音量与音乐音量', () => {
  assert.equal(mediaGain(1, 1), 1)
  assert.equal(mediaGain(0, 1), 0)
  assert.equal(mediaGain(1, 0), 0)
  assert.equal(mediaGain(0.5, 0.5), mediaGain(1, 0.25))
})
