import type { EraMetaRaw } from "./types";

/** V4.0 clubs: only the sides whose coach and honours were checked. No context is better than a guess. */
export const META: Record<string, EraMetaRaw> = {
  "basel-2009": { coach: ["Thorsten Fink", "Murat Yakin"], honours: [["league", 2010], ["league", 2011], ["league", 2012], ["league", 2013], ["league", 2014], ["cup", 2010], ["cup", 2012]], src: ["https://en.wikipedia.org/wiki/2009%E2%80%9310_Swiss_Cup", "https://en.wikipedia.org/wiki/2010%E2%80%9311_FC_Basel_season", "https://en.wikipedia.org/wiki/2011%E2%80%9312_FC_Basel_season", "https://en.wikipedia.org/wiki/2013%E2%80%9314_FC_Basel_season"] },
  "rosenborg-1995": { coach: ["Nils Arne Eggen", "Trond Sollied"], honours: [["league", 1995], ["league", 1996], ["league", 1997], ["league", 1998], ["league", 1999], ["league", 2000], ["cup", 1995], ["cup", 1999]], src: ["https://en.wikipedia.org/wiki/List_of_Rosenborg_BK_managers", "https://snl.no/Rosenborg_Ballklub"] },
  "copenhagen-2008": { coach: ["Ståle Solbakken"], honours: [["league", 2009], ["league", 2010], ["league", 2011], ["cup", 2009], ["cup", 2012]], src: ["https://www.fck.dk/en/honours"] },
  "sparta-prague-1998": { coach: ["Ivan Hašek", "Zdeněk Ščasný"], honours: [["league", 1999], ["league", 2000], ["league", 2001]], src: ["https://en.wikipedia.org/wiki/AC_Sparta_Prague"] },
  "bodo-glimt-2020": { coach: ["Kjetil Knutsen"], honours: [["league", 2020], ["league", 2021], ["league", 2023], ["league", 2024]], style: "pressing", src: ["https://en.wikipedia.org/wiki/FK_Bod%C3%B8/Glimt"] },
  "tigres-2015": { coach: ["Ricardo Ferretti"], honours: [["league", 2015], ["league", 2016], ["league", 2017], ["league", 2019], ["concacaf-cl", 2020]], style: "possession", src: ["https://rsssf.org/tablest/tigres.html", "https://www.concacaf.com/champions-cup/news/tigres-thanks-ferretti-for-memorable-11-year-tenure"] },
  "sundowns-2014": { coach: ["Pitso Mosimane"], honours: [["league", 2014], ["league", 2016], ["league", 2018], ["league", 2019], ["cup", 2015], ["caf-cl", 2016]], style: "possession", src: ["https://en.wikipedia.org/wiki/Mamelodi_Sundowns_F.C."] },
};
