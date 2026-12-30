// Fixed playlists, one "artist|title" per line. The preview is looked up at Apple while playing.
const LISTS = {
  "60's": `The Beatles|Hey Jude
The Beatles|Let It Be
The Rolling Stones|Paint It Black
The Rolling Stones|(I Can't Get No) Satisfaction
The Beach Boys|Good Vibrations
The Doors|Light My Fire
Aretha Franklin|Respect
The Mamas & the Papas|California Dreamin'
The Monkees|I'm a Believer
Louis Armstrong|What a Wonderful World
Ben E. King|Stand By Me
Otis Redding|(Sittin' On) The Dock of the Bay
The Kinks|You Really Got Me
Procol Harum|A Whiter Shade of Pale
Simon & Garfunkel|The Sound of Silence
The Animals|The House of the Rising Sun
Marvin Gaye|I Heard It Through the Grapevine
The Temptations|My Girl
Jimi Hendrix|All Along the Watchtower
Creedence Clearwater Revival|Proud Mary
Nancy Sinatra|These Boots Are Made for Walkin'
Van Morrison|Brown Eyed Girl
Roy Orbison|Oh, Pretty Woman
The Supremes|You Can't Hurry Love
Steppenwolf|Born to Be Wild`,
  "70's": `ABBA|Dancing Queen
ABBA|Mamma Mia
Queen|Bohemian Rhapsody
Queen|Don't Stop Me Now
Bee Gees|Stayin' Alive
Eagles|Hotel California
Fleetwood Mac|Go Your Own Way
Fleetwood Mac|Dreams
Earth, Wind & Fire|September
Gloria Gaynor|I Will Survive
John Lennon|Imagine
Donna Summer|Hot Stuff
Chic|Le Freak
Elton John|Rocket Man
David Bowie|Heroes
Stevie Wonder|Superstition
The Police|Roxanne
Boney M.|Daddy Cool
Village People|Y.M.C.A.
Billy Joel|Piano Man
Lynyrd Skynyrd|Sweet Home Alabama
Electric Light Orchestra|Mr. Blue Sky
Bill Withers|Lovely Day
Blondie|Heart of Glass
Golden Earring|Radar Love`,
  "80's": `Michael Jackson|Billie Jean
Michael Jackson|Beat It
a-ha|Take On Me
Toto|Africa
Journey|Don't Stop Believin'
Survivor|Eye of the Tiger
Madonna|Like a Virgin
Cyndi Lauper|Girls Just Want to Have Fun
Wham!|Wake Me Up Before You Go-Go
Rick Astley|Never Gonna Give You Up
Europe|The Final Countdown
Bon Jovi|Livin' on a Prayer
Whitney Houston|I Wanna Dance with Somebody
Tears for Fears|Everybody Wants to Rule the World
Eurythmics|Sweet Dreams (Are Made of This)
Prince|Purple Rain
The Police|Every Breath You Take
Phil Collins|In the Air Tonight
Depeche Mode|Just Can't Get Enough
Kenny Loggins|Footloose
Doe Maar|32 Jaar
Het Goede Doel|België
Simple Minds|Don't You (Forget About Me)
Soft Cell|Tainted Love
Guns N' Roses|Sweet Child O' Mine`,
  "90's": `Nirvana|Smells Like Teen Spirit
Oasis|Wonderwall
Backstreet Boys|I Want It That Way
Britney Spears|...Baby One More Time
Spice Girls|Wannabe
Los del Río|Macarena
Haddaway|What Is Love
2 Unlimited|No Limit
Eiffel 65|Blue (Da Ba Dee)
R.E.M.|Losing My Religion
Radiohead|Creep
The Verve|Bitter Sweet Symphony
Alanis Morissette|Ironic
TLC|No Scrubs
Coolio|Gangsta's Paradise
Whitney Houston|I Will Always Love You
Red Hot Chili Peppers|Californication
Snap!|Rhythm Is a Dancer
Vengaboys|We Like to Party!
Hanson|MMMBop
Natalie Imbruglia|Torn
Robbie Williams|Angels
Lou Bega|Mambo No. 5
No Doubt|Don't Speak
Marco Borsato|Dromen Zijn Bedrog`,
  "00's": `OutKast|Hey Ya!
Beyoncé|Crazy in Love
The Killers|Mr. Brightside
Coldplay|Viva la Vida
Rihanna|Umbrella
Eminem|Lose Yourself
The White Stripes|Seven Nation Army
Linkin Park|In the End
Evanescence|Bring Me to Life
Gnarls Barkley|Crazy
Amy Winehouse|Rehab
Black Eyed Peas|I Gotta Feeling
Lady Gaga|Poker Face
Kylie Minogue|Can't Get You Out of My Head
Shakira|Hips Don't Lie
Nelly Furtado|Say It Right
Justin Timberlake|SexyBack
Franz Ferdinand|Take Me Out
Gorillaz|Feel Good Inc.
Kings of Leon|Sex on Fire
Usher|Yeah!
50 Cent|In da Club
Avril Lavigne|Complicated
MGMT|Kids
Anouk|Nobody's Wife`,
  'Classic rock': `Led Zeppelin|Whole Lotta Love
Led Zeppelin|Stairway to Heaven
AC/DC|Back In Black
AC/DC|Highway to Hell
Deep Purple|Smoke On the Water
Black Sabbath|Paranoid
Pink Floyd|Another Brick In the Wall, Pt. 2
Pink Floyd|Wish You Were Here
The Who|Baba O'Riley
Queen|We Will Rock You
The Rolling Stones|Gimme Shelter
Jimi Hendrix|Purple Haze
Aerosmith|Dream On
Boston|More Than a Feeling
Dire Straits|Sultans of Swing
Creedence Clearwater Revival|Fortunate Son
ZZ Top|La Grange
Lynyrd Skynyrd|Free Bird
Guns N' Roses|Paradise City
Van Halen|Jump
Kansas|Carry On Wayward Son
Blue Öyster Cult|(Don't Fear) The Reaper
Thin Lizzy|The Boys Are Back In Town
Free|All Right Now
Golden Earring|Twilight Zone`,
  'Drum & bass': `Pendulum|Tarantula
Pendulum|Watercolour
Pendulum|Propane Nightmares
Pendulum|Slam
Chase & Status|Baddadan
Chase & Status|Blind Faith
Chase & Status|End Credits
Sub Focus|Tidal Wave
Sub Focus|Rock It
Netsky|Rio
Netsky|Come Alive
Rudimental|Waiting All Night
DJ Fresh|Gold Dust
DJ Fresh|Louder
Wilkinson|Afterglow
Sigma|Nobody to Love
Sigma|Changing
Roni Size|Brown Paper Bag
Goldie|Inner City Life
Shy FX|Original Nuttah
Nero|Innocence
Adam F|Circles
venbee|messy in heaven
piri|soft spot
Andy C|Heartbeat Loud
High Contrast|If We Ever
Delta Heavy|White Flag
Dimension|UK
Matrix & Futurebound|Control
Culture Shock|Troglodyte`,
};
const listTracks = name => LISTS[name].split('\n').map(line => {
  const [artist, title] = line.split('|');
  return { artist, title, artists: [artist, ...artist.split(/\s*&\s*/)] };
});
if (typeof module !== 'undefined') module.exports = { LISTS, listTracks };
