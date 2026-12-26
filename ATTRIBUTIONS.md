# Popeye Ice

E. C. Segar, Thimble Theatre (1929). Only the US public-domain early comic-strip sailor is used. Original logo, pirates and levels. Trademark rights and copyright outside the US may vary. No endorsement implied.
An independent tribute to classic block-pushing maze arcade games; no code, artwork, levels, sound or names from any other game are used.

Phaser 4.2.1 (MIT, lib/LICENSE.md). Lilita One from Google Fonts (assets/OFL.txt).
Platform modules and translation system adapted from JawkGames/popeyegold.

## Artwork
assets/src (hero, items) were generated with OpenAI image generation for JawkGames/popeyecube and reused here. The frozen harbor, ice blocks, spinach blocks, harbor wall and the cover are drawn in code (js/art.js).

## Audio (assets/audio, .ogg + .mp3)
Effects from Wyzowl SFX Kit (https://github.com/wyzowl/sfx-kit), CC0 1.0. Ice sliding, cracking, shattering, wall rumble, stun, hatch, clink and thud are synthesized in code (js/audio.js).

|File|Source|Use|
|---|---|---|
| push | impacts/impact-light-firm| pushing a block, kicking a stunned enemy |
| register | money/money-register| spinach line bonus |
| angry | notifications/notification-failure-thud| enemy crushed / knocked out |
| applause | celebration/celebration-applause-small| level done, spinach line |
| pickup | notifications/notification-success-sparkle| frozen enemy broken, spinach line |
| die | notifications/notification-failure-fall| lose a life |
| clear | notifications/notification-success-fanfare| level done |
| victory | celebration/celebration-fireworks| every 4th level done |
| gameover | notifications/notification-failure-low| game over |
| life | notifications/notification-success-flourish| extra life |
| click | interface/click-button-medium| buttons |

Music: Harbor Run (harbor) — original instrumental made for Popeye Tank, CC0 1.0.
