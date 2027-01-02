import forest from './forest.json' with { type: 'json' }
import { features } from './projection.js'
export function infer(peaks, a, rows = features(peaks, a)) {
  return rows
    .map(({ vec, ...note }) => {
      let score = forest.bias
      for (const tree of forest.trees) {
        let node = tree[0]
        while (node.length > 1)
          node = tree[vec[node[0]] <= node[1] ? node[2] : node[3]]
        score += node[0]
      }
      return { ...note, confidence: 1 / (1 + Math.exp(-score)) }
    })
    .sort((x, y) => y.confidence - x.confidence)
}
