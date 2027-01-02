import React from 'react'
const paths = {
 expand:'M5 15l7-7 7 7',
 stop:'M6 6h12v12H6z',
 order:'M3 6h16M3 12h16M3 18h9m4-3 4 3-4 3',
 one:'M5 11V9q0-4 4-4h10m-3-3 3 3-3 3M19 13v2q0 4-4 4H5m3-3-3 3 3 3m2-11 2-1v6',
 sleep:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14ZM17 4v5m-2.5-2.5h5',

  volume: 'M3 9h4l6-5v16l-6-5H3zM16 9q3 3 0 6M19 6q6 6 0 12',
  record:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  listen:
    'M3 14v-2a9 9 0 0 1 18 0v2M3 13h4v7H5a2 2 0 0 1-2-2Zm18 0h-4v7h2a2 2 0 0 0 2-2Z',
  heart: 'M12 20.4 4.1 13A5.5 5.5 0 0 1 12 5.4 5.5 5.5 0 0 1 19.9 13Z',
  queue: 'M3 6h18M3 12h12M3 18h9m5-4v7l5-3.5Z',
  voice: 'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  search: 'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0m-2 5 6 6',
  keys: 'M2.5 5.5h19v13h-19zM7 13v5.5M12 6v12m5-5v5.5M5.6 6v7h2.8V6m7.2 0v7h2.8V6',
  left: 'M20 5H4v14h16zM9 5v14M14 5v14M5 7h3v10H5z',
  right: 'M20 5H4v14h16zM9 5v14M14 5v14M16 7h3v10h-3z',
  shuffle:
    'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  check: 'm5 12 4 4L19 6',
  lock: 'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  settings:
    'm10 2-.6 2.2-2.2 1.3L5 5 3 8.5 4.6 10v4L3 15.5 5 19l2.2-.5 2.2 1.3L10 22h4l.6-2.2 2.2-1.3 2.2.5 2-3.5-1.6-1.5v-4L21 8.5 19 5l-2.2.5-2.2-1.3L14 2z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
  mic: 'M8 7a4 4 0 1 1 8 0v4a4 4 0 0 1-8 0zM8 8h1.6m4.8 0H16M5 10v1a7 7 0 1 0 14 0v-1M12 18v3m-3 0h6',
  midi: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M7 12h.2M9 9h.2M12 7h.2M15 9h.2M17 12h.2M12 18v3',
  close: 'M5 5l14 14M19 5 5 19',
  home: 'M3 10.5 12 3l9 7.5M5 9v11h14V9M9 14v6m3-6v6m3-6v6',
  library: 'M3 4h4v16H3zM7 6h4v14H7M3 8h4M3 16h4M13 6l4-1 4 14-4 1zM16 16l4-1',
  book: 'M12 6Q7 3 2.5 5v14Q7 17 12 20q5-3 9.5-1V5Q17 3 12 6v14M6 9l3 .6m6 0 3-.6',
  file: 'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 15V3M7 8l5-5 5 5',
  history: 'M3.4 10A9 9 0 1 1 5 17M3 4v6h6m3-3v5l3.5 2',
  play: 'M6 4.5v15L19 12Z',
  pause: 'M6.5 5h3v14h-3zM14.5 5h3v14h-3z',
  prev: 'M5 5v14M19 5 8 12l11 7z',
  next: 'M19 5v14M5 5l11 7-11 7z',
  loop: 'M3 11V9q0-3 3-3h14l-3-3m3 3-3 3m4 4v2q0 3-3 3H4l3 3m-3-3 3-3',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  metro: 'M10 3h4l5.5 18h-15L10 3M6 17h12M12 17 20 4m-5 3 3 2M11 8h2',
  note: 'M9 17V6L20 3v12M9 9l11-3M9 17a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0M20 15a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0',
}
export function Icon({ i, size = 21 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      aria-hidden
    >
      <path d={paths[i]} />
    </svg>
  )
}
const repeat = (n, f) =>
  Array.from({ length: n }, (_, i) => (
    <React.Fragment key={i}>{f(i)}</React.Fragment>
  ))
function Keys() {
  return (
    <g strokeWidth=".55" stroke="#28231e">
      <path fill="#fffae9" d="M0 0H150L135 13H-15Z" />
      <path d="M-15 13H135V16H-15Z" fill="#cfc3ae" />
      {repeat(52, (i) => (
        <>
          <path fill="none" d={'M' + i * 2.88 + ' 0l-15 13v3'} />
          {![2, 6].includes(i % 7) && (
            <path
              d={'M' + (i * 2.88 + 2) + ' -1l-10 9h1.7l10-9z'}
              fill="#211f1d"
            />
          )}
        </>
      ))}
    </g>
  )
}
export function Piano({ type: t }) {
  const g = t === 0,
    u = t === 1,
    s = t === 2,
    body = 'url(#wood' + t + ')',
    light = 'url(#shine' + t + ')',
    grain = 'url(#grain' + t + ')'
  const leg = (x, y, h) => (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path d={'M0 0h13l-2 9-3 ' + (h - 10) + 'H4L2 9Z'} fill={body} />
      <path d={'M3 5l2 ' + (h - 8)} stroke="#968775" />
      <path d={'M3 ' + (h - 4) + 'h6v5H3z'} fill="#bca071" />
      <ellipse cx="6" cy={h + 2} rx="3" ry="2.4" />
    </g>
  )
  return (
    <svg
      className="piano"
      viewBox="0 0 260 190"
      stroke="#28231e"
      fill="#26231f"
      strokeWidth=".8"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={'wood' + t} x2=".94" y2=".25">
          {[
            '#191815',
            '#554e45',
            '#2b2824',
            '#191816',
            '#403933',
            '#181715',
          ].map((c, i) => (
            <stop key={i} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={'shine' + t} x2=".18" y2="1">
          {['#756d61', '#292824', '#47433b', '#171614'].map((c, i) => (
            <stop key={i} offset={i / 3} stopColor={c} />
          ))}
        </linearGradient>
        <pattern
          id={'grain' + t}
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 3L3 0" stroke="#f6ecd9" opacity=".22" strokeWidth=".55" />
        </pattern>
        <radialGradient id={'shadow' + t}>
          <stop stopColor="#4c3925" stopOpacity=".31" />
          <stop offset="1" stopColor="#927755" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="132"
        cy="165"
        rx="124"
        ry="14"
        stroke="none"
        fill={'url(#shadow' + t + ')'}
      />
      {g ? (
        <g>
          {leg(209, 87, 55)}
          {leg(47, 105, 57)}
          {leg(167, 120, 55)}
          <path d="M100 109l14 39h17l-6-38h-5l5 34h-9l-10-35z" fill={light} />
          <path d="M106 148l21 2 8-3-1-4-22-2z" />
          <path
            d="M111 148l-8 3m13-2-8 3m13-2-8 3"
            stroke="#b39359"
            strokeWidth="2.4"
          />
          <path
            d="M55 83L107 52Q132 37 205 46Q260 53 224 79Q202 91 191 115L59 103Z"
            fill={body}
          />
          <path
            d="M54 83L106 52Q148 37 213 48Q244 54 222 66Q188 75 177 98Z"
            fill="#ac8960"
          />
          {repeat(19, (i) => (
            <path
              d={
                'M' +
                (70 + i * 5) +
                ' ' +
                (84 + i * 0.6) +
                'L' +
                (130 + i * 5) +
                ' ' +
                (48 + i * 0.6)
              }
              stroke="#614630"
              strokeWidth=".75"
            />
          ))}
          <path
            d="M38 70L169 11Q191 5 220 35L233 51Q233 57 219 58L104 60Z"
            fill={body}
          />
          <path
            d="M39 69L169 12Q191 6 220 36L232 51Q230 55 218 56L103 59Z"
            fill={grain}
          />
          <path
            d="M43 70l129-58q14-4 28 6M46 71l75-11 95-3"
            stroke="#b5a693"
            fill="none"
          />
          <path d="M171 15 194 78" strokeWidth="3" />
          <path d="M171 15 194 78" stroke="#ab9166" />
          <g transform="matrix(.89 .115 0 1 42 73)">
            <path d="M0 1h162v29l-13 10H-13V22Z" fill={light} />
            <path d="M36 -17h95L123 3H27Z" fill={body} />
            <path d="M39-15h89l-6 15H33Z" fill={grain} />
            <path d="M24 3h104v3H24z" />
            <path d="M1 4H155V15H1Z" fill={body} />
            <path d="M68 10h16" stroke="#d2b57c" />
            <g transform="translate(4 15)">
              <Keys />
            </g>
            <path d="M-13 31h152v7H-13z" fill={light} />
            <path
              d="M-15 22Q-3 22 0 1h4v16l-15 14h-4zM138 24Q150 22 154 2h6v23l-16 13h-6Z"
              fill={body}
            />
            <path d="M-11 33h149" stroke="#978779" />
          </g>
        </g>
      ) : (
        <g transform={u ? 'translate(3 0)' : 'translate(1 7)'}>
          <g transform="matrix(1 .085 0 1 42 0)">
            {u || s ? (
              <>
                <path d={'M12 75H180V139H12Z'} fill={body} />
                <path d="M19 92h153v41H19z" fill={u ? grain : light} />
                <path d="M7 141h178v5H7Z" fill={light} />
                <path
                  d="M6 85h10v60l-21 13h-9v-5l19-12zM158 84h8v73h-9v-7l3-9z"
                  fill={body}
                />
                <path d="M166 84l19-13v73l-19 13z" fill={light} />
                <path
                  d="M44 123H151M44 125H151"
                  stroke="#857764"
                  opacity=".6"
                />
                {repeat(3, (i) => (
                  <path
                    d={'M' + (91 + i * 6) + ' 140l-9 7v2l4-1 8-7Z'}
                    fill="#caae75"
                  />
                ))}
              </>
            ) : (
              <>
                <path
                  d="M19 77l120 74h11L33 76M148 76 25 153h-11l120-77"
                  fill={light}
                />
                <path
                  d="M48 67l112 69h10L63 66M167 66 46 140H34l116-74"
                  fill={body}
                />
                <path d="M-1 155l49-19m80 20 47-20" strokeWidth="6" />
                <circle cx="82" cy="113" r="3" fill="#9a8c77" />
              </>
            )}
            {u ? (
              <>
                <path d="M5 32L28 21h159v117l-22 16V34Z" fill={body} />
                <path d="M4 32h161v54H4Z" fill={light} />
                <path d="M8 36h152v34H8Z" fill={body} />
                <path d="M10 38h148v30H10Z" fill={grain} />
                <path d="M2 31l22-12h166l-24 13Z" fill={light} />
                <path d="M2 31h164v4H2zM2 70h164v4H2z" />
                <path d="M3 32h160M6 72h155M6 85h155" stroke="#b8a891" />
                <path d="M48 67h70l4-18H52Z" fill={light} />
                <path d="M46 66h74v2H46z" fill="#9b8a75" />
                <path
                  d="M1 98h8l-2 8-3 6-2 39h-6l-2-42-5-12zM150 97h9l-1 11-2 8-1 39h-7l-1-40-4-14z"
                  fill={light}
                />
              </>
            ) : (
              <>
                <path
                  d="M44 69l6-32h90l-7 32ZM53 62h75l4-20H57Z"
                  fillRule="evenodd"
                  fill={body}
                />
                <path d="M88 39l-5 27m12-27-5 27" strokeWidth="3" />
                <path d="M-1 75l25-15h168l-26 17Z" fill={light} />
                {repeat(2, (j) => (
                  <g transform={'translate(' + (14 + j * 119) + ' 0)'}>
                    {repeat(8, (i) => (
                      <path
                        d={'M' + i * 4 + ' 72l14-9'}
                        stroke="#161613"
                        strokeWidth="2"
                      />
                    ))}
                  </g>
                ))}
                <path
                  d="M45 69h75M44 71h75"
                  stroke="#b4aa9b"
                  strokeDasharray="2 3"
                />
                <path d="M76 67h16l4-4H80z" fill="#99856b" />
              </>
            )}
            <g transform={'translate(0 ' + (u ? 84 : 74) + ')'}>
              <path d="M-15 12 3 0h161l28-14V2l-32 25H-15z" fill={body} />
              <g transform="translate(6 0)">
                <Keys />
              </g>
              <path d="M-15 16h169v10H-15Z" fill={light} />
              <path d="M-15 17h169M-15 24h169" stroke="#a09586" />
              <path
                d="M-15 16V9L1-3h6v5L-9 16ZM142 14l14-13V-3h9v10l-11 10H142Z"
                fill={body}
              />
            </g>
            {u && <path d="M72 80h20" stroke="#c5a36d" strokeWidth="1.8" />}
          </g>
          {t === 3 && (
            <>
              <path
                d="M229 86C252 104 208 135 225 153Q238 164 211 167L184 164"
                fill="none"
                strokeWidth="2"
              />
              <g transform="translate(171 161) rotate(10)">
                <rect width="19" height="9" rx="2" />
                <path d="M0 1h-10v7H0z" fill="#a49882" />
                <path d="M-6 2v5" strokeDasharray="2 1" />
              </g>
            </>
          )}
        </g>
      )}
    </svg>
  )
}
export const collection = {
  star: '小星星',
  ode: '欢乐颂',
  bach: 'C 大调前奏曲',
  elise: '致爱丽丝',
  minuet: 'G 大调小步舞曲',
  farmer: '快乐的农夫',
  arabesque: '阿拉伯风格曲',
  minor: 'G 小调小步舞曲',
  melody: '旋律',
  candour: '坦率',
  rain: 'E 小调前奏曲',
  leaf: '天真烂漫',
  dream: '梦幻曲',
  sonata: 'C 大调钢琴奏鸣曲 · 第一乐章',
  turca: '土耳其进行曲',
  moonlight: '月光奏鸣曲 · 第一乐章',
}
export function Cover({ id }) {
  const [failed, error] = React.useState('')
  const title = collection[id] || id
  return failed === id ? (
    <span className="cover backup">{title}</span>
  ) : (
    <img
      className="cover"
      width="90"
      height="120"
      alt={title + '封面'}
      src={'./covers/' + id + '.svg?v=' + __PIANORA__.version}
      onError={() => error(id)}
    />
  )
}
