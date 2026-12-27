My virtual resume and personal website :)

## Link preview

Sharing the site's address shows the D m mark, and in Messages on iOS and
macOS the mark moves: the three figures do a wave. That is an `og:video` tag
pointing straight at a short MP4 (`public/images/preview/dm.mp4`), which
Messages plays muted on a loop; everywhere else shows the still
(`dm.png`). `pnpm preview:render` rebuilds both from `public/logo.svg`
(needs ffmpeg). Messages caches a preview by its address, so after changing
the animation rename the files and update the paths in `src/app/layout.tsx`.

Articles keep their own picture as their preview.

## Writing

`/writing` lists my articles and `/writing/<slug>` renders each one on this
site, with a link back to where it was first published.

- **Posts written for this site** are first published here, so there is no
  link back and the page is its own canonical address. Their copy is in
  `src/data/articles/posts.json`: one entry per post, in the same shape as the
  other files (`"source": "site"` and no `url`). A post without a picture is
  shared with the D m mark as its preview.
- **Medium** posts come from the Medium feed when the site is built, so a new
  post appears on the next deploy with nothing to do here.
- **Browserbase** posts have no feed, so their copy is stored in the repo:
  `src/data/articles/browserbase.json`, with the pictures in
  `public/images/articles/`.

`pnpm articles:sync` refreshes both. To add a Browserbase post, put its URL
in `src/data/articles/links.json` and run it. It also saves a snapshot of the
Medium feed (`medium.json`), which the site falls back on if the feed cannot
be reached and which keeps posts that have dropped off the feed (Medium only
carries the latest ten) — so run it now and then.

The stored files are plain data and can be edited by hand. The typography is
in `src/app/(site)/writing/article.css`.

Subheadings link to themselves, by their words: "What's inside" in an article
is `/writing/<slug>#whats-inside`, and the home page's sections are `/#about`,
`/#roles` and `/#education`. Click a heading to go to it and put that address
in the bar. (A heading with a link of its own in it is not itself a link, but
has its address all the same.)

Every article's link preview (X, LinkedIn, Messages) is made when the site is
built, by `src/app/(site)/writing/[slug]/opengraph-image.ts`: its cover, or
else its first picture, as a 1200×630 JPEG served from this site, with the D m
mark for an article that has no picture. A picture much taller than that is
shown whole over a blurred copy of itself rather than cropped.

## Gallery

`/gallery` is pieces I like, floating on the page: frame against frame,
fitted together like a collage, each picture keeping its own proportions,
with a little ironwork in among them. Click a piece and the whole hang comes
toward you, with the piece on one side and its label on the other.

### Adding a piece

1. Copy the piece's page URL from the museum's site and add it to
   `src/data/gallery/links.json`.
2. Run `pnpm gallery:sync`.
3. Commit `links.json`, `pieces.json` and the new file(s) in
   `public/images/gallery/pieces/`.

A bare URL is enough for the Met, the Barnes, the Philadelphia Museum of Art
and the Getty: the script reads the image, the facts and (where the museum
publishes one) the description from the page. The Barnes, the Getty and most
PMA pages carry a description; the Met's data does not, so those need a note
of your own. To say more, use an object:

```json
{
  "url": "https://www.getty.edu/art/collection/object/103JNH",
  "about": "Why I like it. Shown in the close-up instead of the museum's description.",
  "frame": "louis"
}
```

| Key                       | What it does                                                                                                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `about`                   | Your own note. Blank lines start new paragraphs.                                                                                                                                          |
| `frame`                   | `louis`, `rocaille`, `salon`, `dutch`, `cassetta`, `reeded` or `plain`. Left out, one is picked from the work's date and school.                                                          |
| `title`, `artist`, `date` | Your wording instead of the museum's.                                                                                                                                                     |
| `realFrame`               | When a museum publishes a photo of the work in its actual frame (the Getty often does), that photo is used. `false` uses a rendered frame instead; `"mask"` is for carved, wavy outlines. |

The de Young and the Legion of Honor sit behind a bot check, so the script
cannot read famsf.org. For those (or any other museum) give the facts yourself
in a `piece` object with an `imageUrl` — the existing San Francisco entries in
`links.json` show the shape.

To remove a piece, delete its entry and run the sync again. The wall re-hangs
itself around whatever is in the list (`src/lib/gallery-layout.ts` packs it;
the wall's shape, the gap between frames and how strongly real size shows are
the numbers at the top of that file).

Downloaded originals are cached in `.cache/gallery/` (git-ignored). Museum
image hosts rate-limit; if one answers with a "try again later" page the
script waits and retries, and a second run picks up anything it missed.

### Frames

The mouldings are rendered by `scripts/gallery/frames.py` (Python 3 with numpy
and Pillow): `pnpm gallery:frames` rebuilds all of them, or pass style names
to rebuild some.

## Birds

There is a flock at the foot of the About page, and no link to it. Every so
often a bird or two flies up from the bottom of the window, has a look around
and leaves. Click one and they dive: the page scrolls down after them, past
the end of what is written, to the flock they came from. Scroll back up
whenever you like and it is put away again; stay, and after a minute or so
the flock comes down to sit, all but one, which comes up to you, flies you
back to the top, does a loop and is gone off one side.

The flock goes where you lead it: it follows a mouse for as long as it keeps
moving, and a finger for as long as it is down, and goes round and round
wherever either stops. Sweep up to the top of the window (or scroll up, or
on a phone flick a finger) and one bird comes with you into the page while
the rest sit down; it follows you about up there, and leaves if you leave it
alone. Sweep down to the foot of the window, or scroll back down, or click
the bird itself, and it takes you back to the flock, which gets up again.
(Any bird over the page can be clicked, whenever it is there: the one flying
you back to the top at the end turns round too.)

The flock is one I watched outside a Trader Joe's in San Francisco, as near
as I can draw it: sixty to a hundred and forty birds (more on a bigger
screen) going round a loose figure eight, never quite together, with two
wires and a rooftop to sit on. Groups come down and go back up, a few break off on
a circuit of their own, and about once a minute everyone sitting takes off at
once and the whole flock flies as one for a while. A click or a tap near
sitting birds scares them up, and so does a mouse or a finger going over the
wire they are on, or over the building.

It is all canvas and no pictures:

- `src/lib/flock.ts` decides where every bird in the flock is. The numbers to
  play with are at the top: how long a lap takes, how many birds, how many
  may sit, how loose the flock gets.
- `src/lib/scouts.ts` flies the birds that come up the page, and
  `src/components/birds/scouts.tsx` decides when they come and moves the page.
  How often is at the top of that file: the first visit is 3 to 8 seconds
  after the page opens, later ones are a minute or so apart, and never within
  20 seconds of the last one, whichever page that was on.
- `src/lib/flight.ts` is what the two share: how a bird banks, glides and
  beats its wings. `src/components/birds/draw.ts` draws them.

Every visit is a different flight. `/birds` is the About page with the birds
sent for: they come at once, and dive without waiting to be clicked. Anyone
whose device asks for less motion is left alone on the About page, and at
`/birds` is put straight at the flock, as a still picture with a Play button.

## Fledge

`/fledge` is the About page with a bird on a line at the foot of it. (The About
page itself had one too, for a while.) Press space (or click it, or tap it)
and it takes off: the page tips over and becomes the ground, exactly as it
was, and you fly up it, over your own scroll. Then there are gates, and each
one lets go a wave that goes out over everything and makes it one step more
real:

| Gate   | What it does                                                 |
| ------ | ------------------------------------------------------------ |
| Depth  | The words stand up off the page, still drawn in ink          |
| Light  | The sun comes on: a white model of it all                    |
| Color  | Flat color, a few tones each, and San Francisco past the top |
| Detail | Downtown for real: glass, traffic, trees; then the bay       |
| Air    | Clouds, haze, and fog coming in through the Gate             |
| Sunset | The end of the day, under the bridge and out over the fog    |

Catch the lights: every fourth one brings another bird along. Fly into
something and it costs you three of them, and for a moment the world drops
back a stage. It takes a bit over two minutes, and then it takes you home: the
bird goes up and away, the world comes undone a wave at a time until there is
only paper, and there is the site again, from the top. The mouse, the arrow
keys, WASD or a finger steer it; space, a press, a second finger or a double
tap held hurries it; M turns the sound off and Esc puts the page back.

The sound does the same as the picture: a few beeps out of a speaker the size
of a coin at first, and an orchestra in a hall by the end, playing the tune
the beeps were.

There is no engine, no models, no textures and no recordings. It is WebGL2 and
Web Audio, and everything in it is worked out from numbers when it starts. It
comes in a file of its own, which is only fetched when the bird is in sight.
All of it is in `src/lib/fledge`:

- `glsl.ts` is where to start: every surface knows how it looks drawn, as a
  model, in flat color and for real, and `finish` decides which of them you
  see, by how far each wave has got.
- `course.ts` is the way through: the gates, the lights, and how much room
  there is to either side.
- `flight.ts` is the game: how the bird flies, what it catches and hits, the
  flock, and the camera. It draws nothing.
- `steer.ts` is what the keys, the mouse and a finger ask of it. How much each
  of them does is in the numbers at the top.
- `page.ts` reads the About page, whatever is on it, and finds the outlines of
  the words; `letters.ts` stands them up.
- `land.ts`, `city.ts`, `bridge.ts`, `sea.ts`, `sky.ts` and `bird.ts` are what
  their names say. The sea is a real one (three sets of waves, added up with a
  Fourier transform each frame) and so is the sky (sunlight, scattered by air).
- `world.ts` draws a frame, in order, and `post.ts` is what is done to the
  picture afterwards. How much trouble it goes to is `FINE` and `LIGHTER` at
  the top of `world.ts` (a phone gets the second), and it draws fewer pixels
  whenever it cannot keep up (`pace.ts`).
- `sound.ts` is the score.
- `board.ts` and `scores.ts` are the leaderboard, in the browser and on the
  server. It is kept in Redis: connect an Upstash one in the Storage tab in
  Vercel and it is there from the next deployment; without one, the game does
  without. Three letters each, by the lights caught and then by the time. A
  score has to come with a ticket from when the bird took off, so it cannot be
  quicker than it says, but anybody who is determined can still make one up. To
  take one off: `ZREVRANGE fledge:production:scores 0 20` in the database's
  console, and then `ZREM fledge:production:scores` with the one it is.

The page goes down to the bird by itself, so it is a link for sending to people.
Nothing on the site links to it. A device that asks for less motion gets a
steadier camera.

`pnpm fledge:film` makes a video of it from the dev server: a shorter way
through the same world, in one shot that never leaves the one bird. See the top
of `scripts/fledge/film.mjs`; where it flies is in `take.mjs`, beside it.

## Stream

`/stream` is a stream of words that does not end and, beside it, a painting of
whatever it is saying. They are one thing: the picture is worked out from the
words, so changing either changes the other. There is one of it, and everybody
who has the page open sees the same words at the same moment. Anybody can
change it at any time, several people at once if they like, and the rest see
it within a second or two. Nothing links to it yet.

The words are text like any other: put the caret anywhere in the dark ones and
type, delete, select or paste. The picture takes it up at the end of a word,
and everybody else gets it when the typing pauses, so nobody sees half a word.
What was said more than two minutes ago is pale, and has set (`wetSince` in
`host.ts`). "Go on from here" drops what comes after the caret and carries on
from there. Blue words came of somebody's hand, and underlined ones are in the
painting. Scrolling back brings back the picture as it was.

In the picture: touch a thing to type over its word, move it, scroll over it
to make it more or less, throw it off the edge, smear the paint, or press an
empty part and say what goes there. A word put there that it has no picture
for, it paints as the word. Whatever is done, the stream takes up in its next
thought.

It is all in `src/lib/stream`:

- `lexicon.ts` is where to start: which words paint which things, and which
  change the hour, the weather or the colour. A new word is one more on a line.
- `mind.ts` is the words, and `sceneAt`, which turns them into a scene. Weight
  and place are kept on each word; the picture remembers nothing by itself.
- `things.ts` and `stage.ts` draw what the painter looks at, small and plain,
  and `paint.ts` copies it in strokes, on a canvas that is never wiped. It
  lays paint only where the canvas is wrong. It paints as the Impressionists
  did: broad dabs, no black, blue shadows, and every touch a little off the
  colour that is meant (`PIGMENTS`, `broken`). (WebGL2, and no image model.)
- `log.ts` is how it is shared. What is kept is not the words but the list of
  everything that was done, and `fold` makes the words of it, the same ones
  for everybody. Undoing takes one thing out of the list. Each word has the
  moment it is said at, so a stop is only a stop on one page.
- `teller.ts` has the next passage written, a little before it is needed.
- `host.ts` hands out what is new and checks whatever anybody does; `keep.ts`
  keeps the list in Redis; `room.ts` is the page's side, which asks for what
  is new every second and a half.
- `settle.ts` finds each new thing its place in the picture, once, so that it
  is in the same place for everybody. (The brushstrokes are each page's own.)
- `voice.ts` is what is said when Claude cannot be reached: `fragments.ts`.
- `brief.ts` is what Claude is told, and `writer.ts` asks it, on the server.

The page is in `src/components/stream`: `sheet.ts` is the text that is typed
in, and finds out which words were changed, and `stream.tsx` is the rest.

With nobody watching, nothing is written and nothing is asked of the database.
The stream stops where it is and goes on when somebody comes. A page that
nobody has touched for half an hour only gets fragments, and one in a hidden
tab or that was stopped gets nothing written for it.

It needs two things in the environment. One is the same Redis as the
leaderboard; without it, each page has a stream of its own. The other is
`ANTHROPIC_API_KEY`, for Claude (Sonnet 5.6); without it the stream is made of
fragments. One passage, about 70 words, does for everybody, so it costs the
same for one visitor as for a thousand. `STREAM_DAILY_PASSAGES` is the most in
a day (1500 if it is not set). Put a spending limit on the key as well.

What somebody types is seen by everybody, so Claude (Haiku 5.5) reads it first
and turns away what should not be there. With no key there is only a short
list of words that are not let in. One visitor can do 400 things in ten
minutes. To begin the stream again from nothing, delete the key
`stream:production:list` in the database, and after a minute reload the page.
