// Words for the World Tour and the museum. Blurbs are the game's fiction; facts are about the real events.
// Sources for every fact: docs/MUSEUM_SOURCES.md
import type { DestId } from './score';

export interface DestCopy {
  /** ISO country code for the flag emoji */
  cc: string;
  /** [English, Filipino, Bisaya] */
  country: readonly [string, string, string];
  city: string;
  /** what real event inspired it */
  inspiredBy: string;
  /** what you will see, told as fiction. [English, Filipino, Bisaya] */
  blurb: readonly [string, string, string];
  /** museum: checked facts about the real event. [English, Filipino, Bisaya] */
  facts: readonly (readonly [string, string, string])[];
  /** https URL supporting the facts */
  source: string;
}

export const DEST_COPY: Record<DestId, DestCopy> = {
  nagaoka: {
    cc: 'JP', country: ['Japan', 'Japan', 'Japan'], city: 'Nagaoka',
    inspiredBy: 'Nagaoka Festival Grand Fireworks Show, including the Phoenix',
    blurb: ['In our sky, a wide golden phoenix rises over a long river of launch points. Look left, then right. Yes, it is that wide.', 'Sa langit natin, may gintong phoenix na aakyat sa mahabang hanay ng paputok. Tingin sa kaliwa, tapos sa kanan. Ganyan kalapad.', 'Sa atong langit, mosaka ang bulawanong phoenix gikan sa taas nga laray sa pabuto. Lingi sa wala, dayon sa tuo. Ingon ana kalapad.'],
    facts: [
      ['The festival traces back to 1879. A restoration festival was held on 1 August 1946, a year after the city was bombed.', 'Mula pa 1879 ang ugat ng pista. Noong 1 Agosto 1946, isang taon matapos bombahin ang lungsod, idinaos ang pista ng pagbangon.', 'Sukad pa sa 1879 ang gigikanan sa pista. Niadtong 1 Agosto 1946, usa ka tuig human gibombahan ang siyudad, gihimo ang pista sa pagbangon.'],
      ['The Phoenix has been a fixture since 2005, a sign of the city rising again after the 2004 Chuetsu earthquake.', 'Bahagi na ang Phoenix mula 2005, tanda ng muling pagbangon ng lungsod matapos ang lindol sa Chuetsu noong 2004.', 'Apil na ang Phoenix sukad 2005, timaan sa pagbangon pag-usab sa siyudad human sa linog sa Chuetsu niadtong 2004.'],
      ['The big shows are on 2 and 3 August along the Shinano River, with the song "Jupiter" by Ayaka Hirahara paired to the Phoenix.', 'Sa 2 at 3 Agosto ang malalaking palabas sa Ilog Shinano, at ang awiting "Jupiter" ni Ayaka Hirahara ang kapareha ng Phoenix.', 'Sa 2 ug 3 Agosto ang dagkong pasundayag daplin sa Suba Shinano, ug ang kantang "Jupiter" ni Ayaka Hirahara ang kauban sa Phoenix.'],
    ],
    source: 'https://www.mlit.go.jp/tagengo-db/common/001564796.pdf',
  },
  hanabi: {
    cc: 'JP', country: ['Japan', 'Japan', 'Japan'], city: 'Omagari',
    inspiredBy: 'Omagari National Japan Fireworks Competition',
    blurb: ['In our sky, one shell at a time gets the whole stage: perfect circles, patient timing, then a creative set that shows off.', 'Sa langit natin, isa-isang shell ang bida: bilog na bilog, hindi nagmamadali, tapos isang malikhaing bahagi na todo pasikat.', 'Sa atong langit, tagsa-tagsa ang shell nga bida: lingin kaayo, walay dali-dali, dayon usa ka mamugnaong bahin nga todo pasikat.'],
    facts: [
      ['The competition dates back to 1910 and is held on the bank of the Omono River in Omagari.', 'Nagsimula pa ang paligsahan noong 1910 at ginaganap sa pampang ng Ilog Omono sa Omagari.', 'Nagsugod pa ang kompetisyon niadtong 1910 ug gihimo sa daplin sa Suba Omono sa Omagari.'],
      ['Makers compete with fireworks they made themselves, including daytime fireworks that paint with coloured smoke.', 'Sariling gawang paputok ang ilinalaban ng mga gumagawa, pati paputok sa araw na kulay-usok ang pangguhit.', 'Kaugalingong hinimo nga pabuto ang gilaban sa mga maghihimo, apil ang pabuto sa adlaw nga koloradong aso ang igdibuho.'],
      ['A creative fireworks category, built around a theme, shapes, colour and music, joined the competition in 1964.', 'Noong 1964 idinagdag ang kategoryang creative fireworks, na may tema, hugis, kulay at musika.', 'Niadtong 1964 gidugang ang kategoryang creative fireworks, nga adunay tema, porma, kolor ug musika.'],
    ],
    source: 'https://banzokubiology.com/omagari-hanabi-history/',
  },
  dubai: {
    cc: 'AE', country: ['United Arab Emirates', 'United Arab Emirates', 'United Arab Emirates'], city: 'Dubai',
    inspiredBy: 'Burj Khalifa New Year\'s Eve celebration in Downtown Dubai',
    blurb: ['In our sky, one very tall needle of light fires floor by floor, with lasers and fountains below. Stiff neck not included.', 'Sa langit natin, isang napakataas na toreng ilaw ang pumuputok palapag-palapag, may laser at fountain sa ibaba. Ingat sa leeg.', 'Sa atong langit, usa ka taas kaayong torre sa suga ang mobuto andana-andana, naay laser ug fountain sa ubos. Pag-amping sa liog.'],
    facts: [
      ['Burj Khalifa officially opened on 4 January 2010 and stands 828 metres tall.', 'Opisyal na binuksan ang Burj Khalifa noong 4 Enero 2010 at may taas na 828 metro.', 'Opisyal nga giablihan ang Burj Khalifa niadtong 4 Enero 2010 ug 828 metros ang gitas-on.'],
      ['For the 2027 countdown, the midnight fireworks were planned in sync with lights, lasers and the Dubai Fountain.', 'Para sa salubong ng 2027, planong isabay ang paputok sa hatinggabi sa mga ilaw, laser at Dubai Fountain.', 'Alang sa pagsugat sa 2027, giplano nga dungan ang pabuto sa tungang gabii sa mga suga, laser ug Dubai Fountain.'],
    ],
    source: 'https://khaleejtimes.com/entertainment/dubai-burj-khalifa-new-year-2027-celebration-behind-the-scenes',
  },
  sydney: {
    cc: 'AU', country: ['Australia', 'Australya', 'Australia'], city: 'Sydney',
    inspiredBy: 'Sydney New Year\'s Eve on the Harbour',
    blurb: ['In our sky, a harbour arch lights up, barges answer from the water, and a golden waterfall pours off the bridge.', 'Sa langit natin, iilaw ang arko sa daungan, sasagot ang mga barge sa tubig, at bubuhos mula sa tulay ang gintong talon.', 'Sa atong langit, mosiga ang arko sa pantalan, motubag ang mga barge sa tubig, ug mobubo gikan sa taytayan ang bulawanong busay.'],
    facts: [
      ['Sydney\'s New Year\'s Eve fireworks began in 1976 as part of the Festival of Sydney.', 'Nagsimula noong 1976 ang paputok sa Bagong Taon ng Sydney bilang bahagi ng Festival of Sydney.', 'Nagsugod niadtong 1976 ang pabuto sa Bag-ong Tuig sa Sydney isip bahin sa Festival of Sydney.'],
      ['There is a 9pm show and a midnight show. The 9pm Calling Country display draws on Indigenous themes and music.', 'May palabas na 9pm at hatinggabi. Ang 9pm na Calling Country ay may tema at musikang Katutubo.', 'Naay pasundayag sa 9pm ug sa tungang gabii. Ang 9pm nga Calling Country naay tema ug musika sa mga Lumad didto.'],
      ['Fireworks fire from the Harbour Bridge, the Opera House, barges and city buildings. A "waterfall" pours from the bridge.', 'Sa Harbour Bridge, Opera House, mga barge at gusali nanggagaling ang paputok. May "talon" pang bumubuhos mula sa tulay.', 'Gikan sa Harbour Bridge, Opera House, mga barge ug bilding ang pabuto. Naa pay "busay" nga mobubo gikan sa taytayan.'],
    ],
    source: 'https://en.wikipedia.org/wiki/Sydney_New_Year%27s_Eve',
  },
  singapore: {
    cc: 'SG', country: ['Singapore', 'Singapore', 'Singapore'], city: 'Singapore',
    inspiredBy: 'Marina Bay Singapore Countdown',
    blurb: ['In our sky, bursts ring the whole bay on the beat, neat as a queue, with wishing lights floating on the water.', 'Sa langit natin, palibot ng look ang putok, sakto sa kumpas, maayos na parang pila, at may mga ilaw ng hiling sa tubig.', 'Sa atong langit, libot sa look ang buto, sakto sa kumpas, hapsay sama sa linya, ug naay suga sa pangandoy sa tubig.'],
    facts: [
      ['The 2026 countdown\'s New Year\'s Eve display, ELYSIUM, was designed as a 360-degree show around Marina Bay.', 'Ang ELYSIUM, palabas sa countdown ng 2026, ay dinisenyo bilang 360-degree na palabas sa palibot ng Marina Bay.', 'Ang ELYSIUM, pasundayag sa countdown sa 2026, gidisenyo isip 360-degree nga pasundayag libot sa Marina Bay.'],
      ['That display ran for 30 minutes from 11pm on 31 December 2025, to a musical score in four segments.', 'Tumagal iyon ng 30 minuto mula 11pm ng 31 Disyembre 2025, kasabay ng musikang may apat na bahagi.', 'Milungtad kadto og 30 minutos sukad 11pm sa 31 Disyembre 2025, uban ang musika nga upat ka bahin.'],
      ['The Urban Redevelopment Authority presented that countdown, with support from the Singapore Tourism Board.', 'Inihandog ang countdown na iyon ng Urban Redevelopment Authority, suportado ng Singapore Tourism Board.', 'Gipresentar kadto nga countdown sa Urban Redevelopment Authority, inabagan sa Singapore Tourism Board.'],
    ],
    source: 'https://www.ura.gov.sg/news/media/pr25-62/',
  },
  london: {
    cc: 'GB', country: ['United Kingdom', 'United Kingdom', 'United Kingdom'], city: 'London',
    inspiredBy: 'London\'s New Year\'s Eve fireworks at the London Eye',
    blurb: ['In our sky, twelve deep bongs, then a giant wheel throws fire in every direction. Very dramatic. Bring a jacket.', 'Sa langit natin, labindalawang malalim na kampana, tapos higanteng gulong na nagsasaboy ng apoy. Madrama. Magdyaket ka.', 'Sa atong langit, dose ka lawom nga bagting, dayon higanteng ligid nga magsabwag og kalayo. Madrama kaayo. Pag-jacket.'],
    facts: [
      ['Big Ben\'s chimes mark the new year, and fireworks launch from the London Eye and from barges on the Thames.', 'Ang kampana ng Big Ben ang hudyat ng bagong taon, at mula sa London Eye at mga barge sa Thames ang paputok.', 'Ang bagting sa Big Ben ang timaan sa bag-ong tuig, ug gikan sa London Eye ug mga barge sa Thames ang pabuto.'],
      ['The Greater London Authority first organised the event for the year 2000.', 'Unang inorganisa ng Greater London Authority ang okasyon para sa taong 2000.', 'Unang giorganisar sa Greater London Authority ang kalihokan alang sa tuig 2000.'],
      ['The 31 December 2026 show was ticketed, with viewing areas including Victoria Embankment and Waterloo Bridge.', 'May tiket ang palabas ng 31 Disyembre 2026, at kabilang sa panooran ang Victoria Embankment at Waterloo Bridge.', 'Naay tiket ang pasundayag sa 31 Disyembre 2026, ug apil sa tan-awanan ang Victoria Embankment ug Waterloo Bridge.'],
    ],
    source: 'https://en.wikipedia.org/wiki/New_Year%27s_Eve_in_London',
  },
  paris: {
    cc: 'FR', country: ['France', 'Pransiya', 'Pransiya'], city: 'Paris',
    inspiredBy: 'Bastille Day (14 July) concert and fireworks at the Eiffel Tower',
    blurb: ['In our sky, an iron lady wears slow roses of blue, white and red while the music takes its time. Bring a date. Or a baguette.', 'Sa langit natin, ang toreng bakal ay may mabagal na rosas na asul, puti at pula. Magsama ng ka-date. O baguette.', 'Sa atong langit, ang torre nga puthaw naay hinay nga rosas nga asul, puti ug pula. Pagdala og ka-date. O baguette.'],
    facts: [
      ['For the 2026 National Day show, more than 80 of the 120 firing posts were installed on the Eiffel Tower itself.', 'Sa palabas ng 2026 Pambansang Araw, mahigit 80 sa 120 puwesto ng paputok ay nasa Eiffel Tower mismo.', 'Sa pasundayag sa 2026 Nasodnong Adlaw, kapin 80 sa 120 ka puwesto sa pabuto anaa sa Eiffel Tower mismo.'],
      ['The evening opened with a concert by the French National Orchestra and the Radio France choirs before the fireworks.', 'Bago ang paputok, may konsiyerto muna ang French National Orchestra at mga koro ng Radio France.', 'Sa wala pa ang pabuto, naay konsiyerto ang French National Orchestra ug mga koro sa Radio France.'],
    ],
    source: 'https://www.sortiraparis.com/en/news/bastille-day/articles/42507-eiffel-tower-fireworks-show-1-600-drones-and-twelve-tableaux-tonight-in-paris',
  },
  hongkong: {
    cc: 'HK', country: ['Hong Kong', 'Hong Kong', 'Hong Kong'], city: 'Hong Kong',
    inspiredBy: 'Lunar New Year fireworks over Victoria Harbour',
    blurb: ['In our sky, barges on the harbour fire in scenes: lucky eights, red and gold, smiles and hearts. Ang pao sold separately.', 'Sa langit natin, eksena-eksena ang mga barge: suwerteng otso, pula at ginto, mga ngiti at puso. Hiwalay ang ang pao.', 'Sa atong langit, matag eksena ang mga barge: suwerteng otso, pula ug bulawan, mga pahiyom ug kasingkasing. Lahi ang ang pao.'],
    facts: [
      ['The first Lunar New Year display was in 1982, sponsored by Jardine Matheson to mark the company\'s 150th anniversary.', 'Noong 1982 ang unang palabas, inisponsor ng Jardine Matheson para sa ika-150 anibersaryo ng kompanya.', 'Niadtong 1982 ang unang pasundayag, gi-sponsor sa Jardine Matheson alang sa ika-150 nga anibersaryo sa kompanya.'],
      ['The display is traditionally held on the evening of the second day of the Lunar New Year, over Victoria Harbour.', 'Kaugaliang ginaganap ito sa gabi ng ikalawang araw ng Lunar New Year, sa Victoria Harbour.', 'Naandan nga gihimo kini sa gabii sa ikaduhang adlaw sa Lunar New Year, sa Victoria Harbour.'],
      ['In 2024 three barges fired a 23-minute show in eight scenes, with lucky number 8 shapes, smiling faces and hearts.', 'Noong 2024, tatlong barge ang naghatid ng 23-minutong palabas sa walong eksena, may hugis 8, nakangiting mukha at puso.', 'Niadtong 2024, tulo ka barge ang naghatag og 23 minutos nga pasundayag sa walo ka eksena, naay porma nga 8, pahiyom ug kasingkasing.'],
    ],
    source: 'https://www.info.gov.hk/gia/general/202402/07/P2024020600304.htm',
  },
  seoul: {
    cc: 'KR', country: ['South Korea', 'Timog Korea', 'Habagatang Korea'], city: 'Seoul',
    inspiredBy: 'Seoul International Fireworks Festival at Yeouido Hangang Park',
    blurb: ['In our sky, the two banks of a wide river answer each other in mirror image, gentle first, then all the feelings at once.', 'Sa langit natin, naggagayahan ang dalawang pampang ng malawak na ilog, malumanay muna, tapos bugso ang damdamin.', 'Sa atong langit, magtubagay sama sa salamin ang duha ka daplin sa lapad nga suba, hinay sa sugod, dayon bubo ang pagbati.'],
    facts: [
      ['Hanwha has run the festival at Yeouido Hangang Park since 2000 as a social contribution event.', 'Mula 2000, pinatatakbo ng Hanwha ang pista sa Yeouido Hangang Park bilang handog sa komunidad.', 'Sukad 2000, gidumala sa Hanwha ang pista sa Yeouido Hangang Park isip halad sa komunidad.'],
      ['Teams from several countries take turns, and Hanwha closes. The 2026 guests came from the United Kingdom and the United States.', 'Salitan ang mga koponan mula sa iba-ibang bansa, at Hanwha ang panghuli. UK at US ang bisita noong 2026.', 'Mag-ilis-ilis ang mga tim gikan sa lain-laing nasod, ug Hanwha ang katapusan. UK ug US ang bisita niadtong 2026.'],
      ['The 2026 programme planned a mirrored "Decalcomania" display launched from both sides of the Han River.', 'Sa programa ng 2026, may planong magkasalaming "Decalcomania" na pinaputok mula sa magkabilang panig ng Ilog Han.', 'Sa programa sa 2026, naay giplanong "Decalcomania" nga sama sa salamin, gikan sa duha ka daplin sa Suba Han.'],
    ],
    source: 'https://view.asiae.co.kr/en/article/2025082809511253219',
  },
  rio: {
    cc: 'BR', country: ['Brazil', 'Brasil', 'Brazil'], city: 'Rio',
    inspiredBy: 'Réveillon (New Year) on Copacabana Beach',
    blurb: ['In our sky, barges keep a samba beat in green, gold and white, and a waterfall of sparks takes a bow. Sitting still is hard.', 'Sa langit natin, sumasayaw sa samba ang mga barge sa berde, ginto at puti, may talon ng kislap pa. Mahirap umupo lang.', 'Sa atong langit, mosayaw og samba ang mga barge sa berde, bulawan ug puti, naa pay busay sa aligato. Lisod ang maglingkod ra.'],
    facts: [
      ['After a 2000 accident on the sand, the fireworks were moved to barges out at sea.', 'Matapos ang aksidente sa buhanginan noong 2000, inilipat sa mga barge sa dagat ang paputok.', 'Human sa aksidente sa balas niadtong 2000, gibalhin ang pabuto sa mga barge sa dagat.'],
      ['People traditionally wear white, linked to honouring Iemanjá, a sea deity, and to renewal.', 'Kaugaliang nakaputi ang mga tao, bilang paggalang kay Iemanjá, diyosa ng dagat, at tanda ng panibagong simula.', 'Naandan nga magputi ang mga tawo, pagtahod kang Iemanjá, diyosa sa dagat, ug timaan sa bag-ong sinugdanan.'],
      ['Before midnight, many offer flowers and gifts to the sea for Iemanjá.', 'Bago maghatinggabi, marami ang nag-aalay ng bulaklak at handog sa dagat para kay Iemanjá.', 'Sa wala pa ang tungang gabii, daghan ang mohalad og bulak ug gasa sa dagat alang kang Iemanjá.'],
    ],
    source: 'https://en.wikipedia.org/wiki/New_Year%27s_Eve_in_Copacabana',
  },
  montreal: {
    cc: 'CA', country: ['Canada', 'Kanada', 'Canada'], city: 'Montréal',
    inspiredBy: 'L\'International des Feux at La Ronde',
    blurb: ['In our sky, the fireworks paint to the music: a quiet brushstroke, a bright splash, then the judges pretend not to cry.', 'Sa langit natin, nagpipinta sa musika ang paputok: banayad na pahid, matingkad na saboy, tapos kunwaring di naiiyak ang hurado.', 'Sa atong langit, mopintal sa musika ang pabuto: hinay nga hagod, hayag nga sabwag, dayon magpakaaron-ingnon ang hurado nga wala mohilak.'],
    facts: [
      ['The competition has been held yearly since 1985, launched over the lake at La Ronde on Saint Helen\'s Island.', 'Taun-taon ang paligsahan mula 1985, pinapaputok sa lawa ng La Ronde sa Saint Helen\'s Island.', 'Matag tuig ang kompetisyon sukad 1985, gipabuto ibabaw sa lanaw sa La Ronde sa Saint Helen\'s Island.'],
      ['Each company sets its fireworks to music, which is also broadcast on radio.', 'Isinasabay ng bawat kompanya ang paputok sa musika, na inilalabas din sa radyo.', 'Gidungan sa matag kompanya ang pabuto sa musika, nga gipasibya usab sa radyo.'],
      ['Companies compete for Gold, Silver and Bronze Jupiter trophies.', 'Naglalaban ang mga kompanya para sa Ginto, Pilak at Tansong Jupiter.', 'Nag-ilog ang mga kompanya sa Bulawan, Pilak ug Bronse nga Jupiter.'],
    ],
    source: 'https://en.wikipedia.org/wiki/L%27International_des_Feux',
  },
  liuyang: {
    cc: 'CN', country: ['China', 'Tsina', 'Tsina'], city: 'Liuyang',
    inspiredBy: 'The fireworks craft and displays of Liuyang',
    blurb: ['In our sky, the workshop town shows off: bamboo crackle first, then daytime-bright colours and tricks in precise formation.', 'Sa langit natin, pasikat ang bayan ng pagawaan: lagutok ng kawayan muna, tapos matitingkad na kulay at pormasyong sakto.', 'Sa atong langit, magpasikat ang lungsod sa mga pabutoan: lagitik sa kawayan una, dayon hayag nga kolor ug sakto nga pormasyon.'],
    facts: [
      ['Liuyang\'s fireworks trade traces back to the Tang and Song dynasties.', 'Mula pa sa mga dinastiyang Tang at Song ang paggawa ng paputok sa Liuyang.', 'Sukad pa sa mga dinastiyang Tang ug Song ang paghimo og pabuto sa Liuyang.'],
      ['Tradition credits a local, Li Tian, with inventing the firecracker by packing black powder into bamboo.', 'Ayon sa tradisyon, si Li Tian na taga-roon ang nakaimbento ng paputok: pulbura sa loob ng kawayan.', 'Sumala sa tradisyon, si Li Tian nga taga-didto ang nag-imbento sa pabuto: pulbura sulod sa kawayan.'],
      ['In 2007 the traditional craft entered China\'s first batch of national intangible cultural heritage listings.', 'Noong 2007, napasama ang tradisyonal na sining sa unang pangkat ng pambansang pamanang pangkultura ng Tsina.', 'Niadtong 2007, naapil ang tradisyonal nga kahanas sa unang hugpong sa nasodnong panulundon sa kultura sa Tsina.'],
    ],
    source: 'https://en.wikipedia.org/wiki/Liuyang_fireworks',
  },
  rhine: {
    cc: 'DE', country: ['Germany', 'Alemanya', 'Alemanya'], city: 'Koblenz',
    inspiredBy: 'Rhein in Flammen (Rhine in Flames)',
    blurb: ['In our sky, lit-up boats drift past castles glowing red, and fireworks rise slowly over the fortress. No rushing on a river.', 'Sa langit natin, dumadaan ang mga de-ilaw na barko sa mga kastilyong namumula, at banayad ang paputok sa ibabaw ng kuta.', 'Sa atong langit, molabay ang mga barkong naay suga daplin sa mga kastilyong mapula, ug hinay ang pabuto ibabaw sa kuta.'],
    facts: [
      ['Rhein in Flammen is a series of five firework events along the Rhine, held between May and September.', 'Ang Rhein in Flammen ay limang pagdiriwang ng paputok sa kahabaan ng Rhine, mula Mayo hanggang Setyembre.', 'Ang Rhein in Flammen lima ka kasaulogan sa pabuto ubay sa Rhine, gikan Mayo hangtod Septiyembre.'],
      ['Illuminated ships sail in an evening convoy so passengers can watch the displays from the water.', 'Naglalayag sa gabi ang hanay ng mga de-ilaw na barko para mapanood ng pasahero ang palabas mula sa tubig.', 'Maglawig sa gabii ang laray sa mga barkong naay suga aron makatan-aw ang pasahero gikan sa tubig.'],
      ['In Koblenz, the grand finale is a high-altitude display over Ehrenbreitstein Fortress.', 'Sa Koblenz, ang pinakafinale ay paputok sa himpapawid sa ibabaw ng kutang Ehrenbreitstein.', 'Sa Koblenz, ang dakong finale mao ang taas nga pabuto ibabaw sa kuta sa Ehrenbreitstein.'],
    ],
    source: 'https://en.wikipedia.org/wiki/Rhein_in_Flammen',
  },
  newyork: {
    cc: 'US', country: ['United States', 'Estados Unidos', 'Estados Unidos'], city: 'New York',
    inspiredBy: 'Macy\'s 4th of July Fireworks',
    blurb: ['In our sky, barges on two rivers trade volleys in red, white and blue, and a yellow waterfall drops from a great bridge.', 'Sa langit natin, palitan ng putok ang mga barge sa dalawang ilog sa pula, puti at asul, at may dilaw na talon mula sa tulay.', 'Sa atong langit, magbalos og buto ang mga barge sa duha ka suba sa pula, puti ug asul, ug naay dalag nga busay gikan sa taytayan.'],
    facts: [
      ['Macy\'s first show was in 1958, and it became an annual Independence Day event in 1976.', 'Noong 1958 ang unang palabas ng Macy\'s, at naging taunan tuwing Independence Day mula 1976.', 'Niadtong 1958 ang unang pasundayag sa Macy\'s, ug nahimong tinuig sa Independence Day sukad 1976.'],
      ['The launch sites have moved over the years between the East River, the Hudson River and Upper New York Bay.', 'Palipat-lipat ang pinagpapaputukan: East River, Hudson River at Upper New York Bay.', 'Nagbalhin-balhin ang pabutoanan sa katuigan: East River, Hudson River ug Upper New York Bay.'],
      ['A different New York tradition: the first Times Square ball drop was on 31 December 1907.', 'Ibang tradisyon naman ng New York: unang bumaba ang bola sa Times Square noong 31 Disyembre 1907.', 'Lahi nga tradisyon sa New York: unang mikanaog ang bola sa Times Square niadtong 31 Disyembre 1907.'],
    ],
    source: 'https://en.wikipedia.org/wiki/Macy%27s_4th_of_July_Fireworks',
  },
  taipei: {
    cc: 'TW', country: ['Taiwan', 'Taiwan', 'Taiwan'], city: 'Taipei',
    inspiredBy: 'Taipei 101 New Year\'s Eve fireworks',
    blurb: ['In our sky, a bamboo-joint tower bursts segment by segment while its face plays pictures. It is one very busy building.', 'Sa langit natin, ang toreng parang kawayan ay pumuputok bawat hati habang may palabas sa dingding. Busy ang gusali.', 'Sa atong langit, ang torre nga morag kawayan mobuto matag lutas samtang naay salida sa bungbong. Busy kaayo ang bilding.'],
    facts: [
      ['Taipei 101\'s New Year\'s Eve fireworks began in 2004, with the pyrotechnics installed on the tower itself.', 'Noong 2004 nagsimula ang paputok sa Bagong Taon ng Taipei 101, na nakakabit sa mismong tore.', 'Niadtong 2004 nagsugod ang pabuto sa Bag-ong Tuig sa Taipei 101, nga gitaod sa torre mismo.'],
      ['An LED screen called the T-Pad plays animations on the facade, in time with the music and fireworks.', 'Ang LED screen na T-Pad ay nagpapalabas ng animasyon sa harap ng tore, sabay sa musika at paputok.', 'Ang LED screen nga T-Pad magpasalida og animasyon sa atubangan sa torre, dungan sa musika ug pabuto.'],
      ['The show that welcomed 2020 lasted 300 seconds and used about 16,000 fireworks.', 'Ang salubong sa 2020 ay tumagal ng 300 segundo at gumamit ng mga 16,000 paputok.', 'Ang pagsugat sa 2020 milungtad og 300 segundos ug migamit og mga 16,000 ka pabuto.'],
    ],
    source: 'https://techcrunch.com/2018/12/30/a-look-inside-the-taipei-101-new-years-eve-fireworks-show-as-it-goes-green',
  },
  cebu: {
    cc: 'PH', country: ['Philippines', 'Pilipinas', 'Pilipinas'], city: 'Cebu',
    inspiredBy: 'Sinulog, the Cebu-Cordova bridge skyline and Filipino New Year\'s Eve customs',
    blurb: ['In our sky, drums go two steps forward, the bridge lights up, and Cebu closes the trip. Home na. Torotot at the ready.', 'Sa langit natin, umuusad-umaatras ang tambol, iilaw ang tulay, at sa Cebu ang huling hirit. Uwi na. Ihanda ang torotot.', 'Sa atong langit, moabante-atras ang tambol, mosiga ang taytayan, ug Cebu ang pangkatapusan. Pauli na ta. Andama ang torotot.'],
    facts: [
      ['Sinulog, held in Cebu City on the third Sunday of January, honours the Santo Niño. The name comes from sulog, water current.', 'Ang Sinulog, tuwing ikatlong Linggo ng Enero sa Cebu City, ay parangal sa Santo Niño. Galing ang pangalan sa sulog, agos ng tubig.', 'Ang Sinulog, matag ikatulong Dominggo sa Enero sa Cebu City, pasidungog sa Santo Niño. Gikan ang ngalan sa sulog sa tubig.'],
      ['The Cebu-Cordova Link Expressway, 8.9 km long, linking Cebu City and Mactan, was inaugurated on 27 April 2022.', 'Ang 8.9 km na Cebu-Cordova Link Expressway, na nagdurugtong sa Cebu City at Mactan, ay pinasinayaan noong 27 Abril 2022.', 'Ang 8.9 km nga Cebu-Cordova Link Expressway, nga nagsumpay sa Cebu City ug Mactan, gipasinayaan niadtong 27 Abril 2022.'],
      ['At New Year, many Filipinos make noise with torotot and pots to drive off bad luck, and set out round fruits for prosperity.', 'Sa Bagong Taon, nag-iingay gamit ang torotot at kaldero laban sa malas, at naghahain ng bilog na prutas para sa suwerte.', 'Sa Bag-ong Tuig, magsaba gamit ang torotot ug kaldero batok sa malas, ug mag-andam og lingin nga prutas alang sa swerte.'],
    ],
    source: 'https://en.wikipedia.org/wiki/Sinulog_festival',
  },
};
