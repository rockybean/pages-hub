import React from 'react'
import { Icon } from './art'
const list = (n, f) =>
  Array.from({ length: n }, (_, i) => (
    <React.Fragment key={i}>{f(i)}</React.Fragment>
  ))
const grad = (id, colors, y = 0) => (
  <linearGradient id={id} x2={1 - y} y2={y}>
    {colors.split(' ').map((v, i, a) => (
      <stop key={i} offset={i / (a.length - 1)} stopColor={'#' + v} />
    ))}
  </linearGradient>
)
export function Hall() {
  const leg = (x, y, h) => (
    <g transform={`translate(${x} ${y}) scale(1 ${h / 130})`}>
      <path fill="url(#ebony)" d="M-15 0h30l-2 19-5 5-3 92H-5l-4-92-4-5Z" />
      <path
        stroke="#b99e70"
        strokeWidth=".9"
        d="M-12 19h23M-7 25l4 86M-13 14h24"
      />
      <path fill="url(#brass)" d="M-6 111H6v9H-6zM-2 118h4v7h-4z" />
      <circle cy="126" r="4" fill="#40362a" stroke="#b59a67" strokeWidth="2" />
    </g>
  )
  return (
    <svg className="hall" aria-hidden="true" viewBox="0 0 1080 480">
      <defs>
        {grad(
          'ebony',
          '151714 433e32 201f1b 161819 34342f 161512 413f36 171916',
        )}
        {grad('brass', '6e4d26 e6c38a ffeaaf b48743 ffe5a1 a7793d')}
        {grad('rim', '403e33 171916 38362f 191916', 1)}
        {grad('lid', '171715 36342c 232420 454138 191a19 272922')}
        {grad('column', 'a08459 e9d8be fff6df c1a480 ae8c59 fff2da')}
        <radialGradient id="shade">
          <stop stopColor="#563312" stopOpacity=".39" />
          <stop offset="1" stopColor="#785633" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="halo">
          <stop stopColor="#fffef0" />
          <stop offset=".56" stopColor="#fff9e4" />
          <stop offset="1" stopColor="#e3c592" stopOpacity=".1" />
        </radialGradient>
        <radialGradient id="mist">
          <stop offset=".31" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="veil">
          <ellipse cx="540" cy="239" rx="535" ry="254" fill="url(#mist)" />
        </mask>
        <pattern id="etch" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5 5 0" stroke="#f7d49b" opacity=".16" strokeWidth=".7" />
        </pattern>
      </defs>
      <g mask="url(#veil)">
        <rect width="1080" height="480" fill="url(#halo)" />
        <g fill="none" stroke="#ae8853" opacity=".48">
          {list(7, (i) => (
            <path
              d={`M${305 - i * 7} 342V226a${235 + i * 7} ${208 + i * 7} 0 0 1 ${470 + i * 14} 0v116`}
              strokeWidth={i === 3 ? 5 : 1}
            />
          ))}
          {list(15, (i) => (
            <path
              d="M540 12V340"
              transform={`rotate(${(i - 7) * 12} 540 227)`}
              opacity=".4"
            />
          ))}
          {list(4, (i) => (
            <path d={`M50 ${320 + i * 6}H1030`} />
          ))}
          {list(23, (i) => (
            <path
              d={`M${540 + (i - 11) * 31} 342l${(i - 11) * 116} 140`}
              opacity=".44"
            />
          ))}
          {list(7, (i) => (
            <path d={`M10 ${348 + i * i * 3}H1070`} opacity=".44" />
          ))}
        </g>
        {list(2, (k) => (
          <g transform={k ? 'translate(1080 0) scale(-1 1)' : ''}>
            {list(3, (i) => (
              <g
                transform={`translate(${238 - i * 108} ${52 - i * 51}) scale(${1 + i * 0.24})`}
                fill="url(#column)"
                opacity=".61"
                stroke="#ab8d65"
              >
                <path d="M-32 8h64v7h-64zm4 9h56l-10 19v235h-36V36ZM-24 272h48v12h-48zm-6 12h60v8h-60z" />
                {list(7, (j) => (
                  <path d={`M${j * 5 - 15} 39v228`} strokeWidth="1.4" />
                ))}
                {list(5, (j) => (
                  <path d={`M-22 ${j * 4 + 18}h44`} />
                ))}
                <path d="M20 165v-61q0-34 33-34t33 34v185H20Z" fill="none" />
                <path
                  d="M26 260V105q0-29 27-29t27 29v155ZM53 78v182M26 117h54m-54 64h54"
                  fill="#fff9e7"
                />
              </g>
            ))}
            <path d="M20 0H435L0 366Z" fill="#fffef2" opacity=".43" />
          </g>
        ))}
      </g>
      <ellipse
        cx="550"
        cy="393"
        rx="413"
        ry="56"
        fill="url(#shade)"
        opacity=".56"
      />
      <ellipse
        cx="554"
        cy="396"
        rx="264"
        ry="20"
        fill="url(#shade)"
        opacity=".44"
      />
      <g strokeLinejoin="round" stroke="#151714" strokeWidth="1.2">
        {leg(743, 220, 121)}
        {leg(351, 250, 141)}
        {leg(572, 276, 153)}
        <g transform="translate(458 267) skewY(7)">
          <path
            d="M-32 0h66l-7 11 5 93h-48l-12-94zm17 14 9 80h27l-5-80Z"
            fill="url(#ebony)"
            fillRule="evenodd"
          />
          <path d="M-20 95h56v10h-56z" fill="url(#rim)" />
          {list(3, (i) => (
            <path
              d={`M${i * 8 - 5} 99l-13 8q-5 4 4 4l13-10V8`}
              fill="url(#brass)"
              stroke="#b79450"
            />
          ))}
        </g>
        <path
          d="M334 194 490 142Q547 122 713 145Q879 166 777 213C694 248 686 229 607 289L321 250Z"
          fill="url(#ebony)"
        />
        <path
          d="M341 192 486 141Q552 128 704 143Q874 160 766 192C689 212 651 201 609 236Z"
          fill="#ba8c4e"
          strokeWidth="6"
        />
        <path d="M396 191 547 151 716 158 574 207Z" fill="#81572b" />
        {list(48, (i) => (
          <path
            d={`M${363 + i * 4.8} ${196 + i * 0.72} L${549 + i * 4.7} ${143 + i * 0.7}`}
            stroke="#f7d695"
            strokeWidth=".78"
          />
        ))}
        <path
          d="M489 150 695 177M532 211 706 155M400 196 584 149"
          stroke="url(#brass)"
          strokeWidth="5"
        />
        <path
          d="M332 190 610 229C669 189 735 209 795 178V218C714 256 682 231 609 287L330 248Z"
          fill="url(#ebony)"
        />
        <path
          d="M611 238C676 196 733 217 794 185M609 279C694 225 726 251 793 211"
          stroke="#8f7751"
          fill="none"
        />
        <path
          d="M330 187 585 39Q631 16 723 83L792 144Q815 165 778 166L497 148Z"
          fill="url(#lid)"
          strokeWidth="4"
        />
        <path
          d="M335 185 585 39Q631 16 723 83L792 144Q815 165 778 166L497 148Z"
          fill="url(#etch)"
        />
        <path
          fill="none"
          d="M339 184 584 42Q627 22 718 83L793 150M361 180 497 146 778 164"
          stroke="url(#brass)"
          strokeWidth="1.8"
        />
        <path d="M593 47 657 211" strokeWidth="7" />
        <path d="M594 47 658 211" stroke="#a5885d" strokeWidth="1.6" />
        <g transform="matrix(1 .139 0 1 333 189)">
          <path d="M0 0h280v58l-29 8H-28V49Z" fill="url(#rim)" />
          <path d="M58 -2 75-47h151L210-2Z" fill="url(#lid)" strokeWidth="3" />
          <path d="M67-6 81-41h137L205-6Z" fill="url(#etch)" stroke="#9c825a" />
          <path d="M50 -3h164v6H50Z" fill="url(#ebony)" />
          <path d="M5 4h265v25H5Z" fill="url(#ebony)" />
          <text
            x="138"
            y="19"
            fontSize="7.5"
            letterSpacing="3"
            fontFamily="Georgia"
            fill="#d6ba77"
            stroke="none"
            textAnchor="middle"
          >
            PIANORA
          </text>
          <path d="M1 25h268" stroke="#a38453" />
          <g transform="matrix(1 0 -1 1 5 27)">
            {list(52, (i) => (
              <path
                d={`M${i * 5} 0h4.9v22H${i * 5}Z`}
                fill="#fff9e7"
                strokeWidth=".42"
              />
            ))}
            {list(
              51,
              (i) =>
                ![1, 4].includes(i % 7) && (
                  <path
                    d={`M${i * 5 + 3.3} -1h3.2v13h-3.2Z`}
                    fill="#171815"
                    strokeWidth=".6"
                  />
                ),
            )}
          </g>
          <path d="M-20 49h267v6H-20Z" fill="#c7baa2" />
          <path d="M-27 55h280v12H-27z" fill="url(#ebony)" />
          <path d="M-22 57h268" stroke="#b1976f" />
          <path
            d="M-29 45Q-4 40-4 1H6v27l-23 24v12h-12ZM240 43Q264 40 264 0h15v47l-26 19h-13Z"
            fill="url(#rim)"
          />
          <path
            d="M241 45q22-4 25-42M-28 46Q-3 39-2 1"
            fill="none"
            stroke="#b5a07d"
          />
        </g>
      </g>
    </svg>
  )
}
export function Welcome({ go, settings, voice, trialEntry }) {
  return (
    <main className="arrival">
      <div className="arrivalTools">
        {voice}
        <button aria-label="设置" onClick={settings}>
          <Icon i="settings" />
        </button>
      </div>
      <div className="mast">
        <img src="./mark.svg" />
        <h1>
          琴序 <span>Pianora</span>
        </h1>
      </div>
      <Hall />
      {trialEntry}
      <div className="doors">
        <button className="primary" onClick={() => go('设备配置')}>
          <Icon i="book" />
          开始学习钢琴
        </button>
        <button className="outlined" onClick={() => go('曲目图书馆')}>
          <Icon i="listen" />
          聆听钢琴音乐
        </button>
      </div>
      <button className="skip" onClick={() => go('琴房')}>
        直接进入琴房 <Icon i="arrow" size={16} />
      </button>
    </main>
  )
}
