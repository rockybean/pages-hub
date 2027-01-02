export const inPart = (n, hand) =>
  hand === '双手' ||
  n.hand === hand ||
  (n.layers?.includes({ 旋律声部: 1, 内声部: 2, 低声部: 3 }[hand]) ?? false)
