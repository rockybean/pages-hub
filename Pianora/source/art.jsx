import React from 'react'
const paths = {
  listen:
    'M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v8H5q-2 0-2-2zM21 13h-4v8h2q2 0 2-2z',
  heart:
    'M12 21C8 18 2 14 2 8.6A5.6 5.6 0 0 1 12 5a5.6 5.6 0 0 1 10 3.6C22 14 16 18 12 21Z',
  queue: 'M3 6h18M3 12h12M3 18h9m5-4v7l5-3.5Z',
  voice: 'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  search: 'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0m-2 5 6 6',
  keys: 'M2 5h20v14H2zM7 5v14M12 5v14M17 5v14M6 5v8h2V5M16 5v8h2V5',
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
  mic: 'M8.4 5.6a3.6 3.6 0 1 1 7.2 0v5.3a3.6 3.6 0 0 1-7.2 0zM8.5 7h1.9m3.2 0h1.9M5 10v1a7 7 0 1 0 14 0v-1M12 18v3.5m-3 0h6',
  midi: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M7 12h.2M9 9h.2M12 7h.2M15 9h.2M17 12h.2M12 18v3',
  close: 'M5 5l14 14M19 5 5 19',
  home: 'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',
  library: 'M4 4v16M8 4v16m4-16v16m3-15 5 14',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
  file: 'M4 14v6h16v-6M12 16V3m-6 6 6-6 6 6',
  history: 'M3 12a9 9 0 1 0 2-6L3 9m0-6v6h6m3-2v6l4 2',
  play: 'M6 4v16l14-8z',
  pause: 'M8 5v14m8-14v14',
  prev: 'M5 5v14M19 5 8 12l11 7z',
  next: 'M19 5v14M5 5l11 7-11 7z',
  loop: 'M3 11V9q0-3 3-3h14l-3-3m3 3-3 3m4 4v2q0 3-3 3H4l3 3m-3-3 3-3',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  metro: 'M10 3h4l6 18H4zM6 17h12M12 17l8-12',
  note: 'M9 17V6l11-3v12M9 17a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0m11-2a3.5 2.5 0 1 1-7 0 3.5 2.5 0 1 1 7 0',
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
      strokeWidth="1.65"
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
export function Cover({ id }) {
  const style =
    { star: '#355948', ode: '#864f39', bach: '#414e5d' }[id] || '#796b54'
  return (
    <svg
      className="cover"
      width="84"
      height="106"
      viewBox="0 0 84 106"
      stroke="#ead4a0"
      fill="none"
    >
      <rect
        x=".5"
        y=".5"
        width="83"
        height="105"
        rx="3"
        fill={style}
        stroke="none"
      />
      <path d="M7 0v106M11 6h67v94H11Z" strokeWidth=".65" />
      {id === 'star' ? (
        <g transform="translate(44,52)">
          {repeat(14, (i) => (
            <path
              transform={'rotate(' + (360 / 14) * i + ')'}
              d="M0-29 3-8 0 0-3-8Z"
              strokeWidth=".55"
            />
          ))}
          <circle r="21" strokeDasharray="1 3" />
        </g>
      ) : id === 'ode' ? (
        <>
          {repeat(9, (i) => (
            <path
              key={i}
              transform={'translate(0 ' + i * 4 + ')'}
              d="M17 52Q45 44 39 24T66 21"
              strokeWidth=".75"
            />
          ))}
          <circle cx="57" cy="67" r="8" />
        </>
      ) : id === 'bach' ? (
        <>
          {repeat(13, (i) => (
            <ellipse
              key={i}
              transform={'rotate(' + i * 14 + ' 44 53)'}
              cx="44"
              cy="53"
              rx="10"
              ry="27"
              strokeWidth=".6"
            />
          ))}
        </>
      ) : (
        <path d="M20 44h46m-46 5h46m-46 5h46m-46 5h46m-46 5h46" />
      )}
    </svg>
  )
}
