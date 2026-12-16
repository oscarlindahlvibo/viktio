export interface CoachMessage {
  id: string;
  category: string;
  condition: string;
  text: string;
  suggestion?: string;
  pausedAllowed: boolean;
  reviewed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
}

function template(
  id: string, category: string, condition: string, text: string, suggestion?: string, pausedAllowed = true,
): CoachMessage {
  return { id, category, condition, text, suggestion, pausedAllowed, reviewed: false, reviewed_by: null, reviewed_at: null };
}

export const COACH_TEXTS: readonly CoachMessage[] = [
  template("S01", "Småätande och sug", "Självvalt kvällssug", "Vad skulle passa just nu – något att äta, en paus eller en stund för dig själv?", "Om du är hungrig kan du välja något enkelt att äta, till exempel en smörgås eller frukt och yoghurt."),
  template("S02", "Småätande och sug", "Efter middag, fortfarande hungrig", "Är du fortfarande hungrig? Välj något mer att äta. Vad skulle kännas bra och finnas nära till hands?"),
  template("S03", "Småätande och sug", "Efter middag, osäker", "Vill du känna efter vad du behöver? Ett kvällsmål är ett alternativ även om middagen nyss var.", "Se om det finns något du vill äta, till exempel en smörgås eller lite yoghurt."),
  template("S04", "Småätande och sug", "Självvald rutin framför tv:n", "Om du vill äta framför tv:n kan du lägga upp det du vill ha i en skål och slå dig ner."),
  template("S05", "Småätande och sug", "Sen hemkomst, hungrig", "Du kom hem sent. Finns det något enkelt du kan äta snart?"),
  template("S06", "Småätande och sug", "Intensivt självrapporterat sug", "Vill du observera suget en kort stund? Lägg märke till var det känns och om känslan förändras. Du kan avbryta när du vill.", "Prova ett vanligt andetag och välj sedan om du vill äta eller göra något annat."),
  template("S07", "Småätande och sug", "Under påbörjad sugövning", "Lägg märke till tanken som dök upp. Ta ett vanligt andetag och välj sedan vad som passar dig."),
  template("S08", "Småätande och sug", "Efter avslutad sugövning", "Hur känns det nu? Du får välja att äta, göra något annat eller låta beslutet vänta."),
  template("S09", "Småätande och sug", "Självrapporterad stress", "Det låter som att det varit mycket. Vad skulle hjälpa de närmaste minuterna – något att äta, lite lugn eller att prata med någon?", "Ta en kort paus och välj en sak du behöver de närmaste minuterna."),
  template("S10", "Småätande och sug", "Stress mellan möten, plan efterfrågas", "Vill du prova den här planen? Om mötet drar över, så tar jag min paus när det är slut och äter mitt mellanmål om jag är hungrig."),
  template("S11", "Småätande och sug", "Självrapporterad tristess", "När du har tråkigt, vad brukar kännas skönt? Du kan välja musik, en annan aktivitet eller något att äta om det är vad du vill ha.", "Spela en låt du tycker om eller välj något att äta om du vill."),
  template("S12", "Småätande och sug", "Köksskåpet som självvald signal", "Om du ofta öppnar skåpet av gammal vana kan du ställa det du brukar vilja välja där du ser det lätt."),
  template("S13", "Småätande och sug", "Fikabord på jobbet", "Vill du fika? Ta det du är sugen på och ge dig själv en stund att njuta av pausen."),
  template("S14", "Småätande och sug", "Flera timmar utan mat enligt användaren", "Det var ett tag sedan du åt. Ett mellanmål eller en måltid kan vara ett bra nästa steg."),
  template("S15", "Småätande och sug", "Användaren vill undvika stressigt snabbbeslut", "Vilket mellanmål skulle vara lätt att ordna nästa gång det blir bråttom?"),
  template("S16", "Småätande och sug", "Användaren uppger att dagen känns förstörd", "Dagen får fortsätta som vanligt. När nästa måltid kommer kan du äta som du brukar."),
  template("S17", "Småätande och sug", "Noll eller negativt grundsaldo efter sparad logg, tillåten matcoach", "Nästa måltid kan följa din vanliga rytm. Är du hungrig kan du äta redan nu.", undefined, false),
  template("S18", "Småätande och sug", "Användaren vill ta något sött", "Du kan välja det du är sugen på och ta en stund att smaka. Vill du ha något mer efteråt kan du känna efter då."),
  template("S19", "Småätande och sug", "Sömnbrist, självvalt kvällsstöd", "En trött kväll kan få vara enkel. Välj något lätt att ordna om du behöver äta, och ge dig själv tid att landa."),
  template("S20", "Småätande och sug", "Sug i mataffären", "Vad vill du ha hemma när veckan blir stressig? Välj något som är gott och går snabbt att ta fram."),
  template("S21", "Småätande och sug", "Självrapporterad oro inför social middag", "Vill du välja en sak som gör kvällen enklare? Du kan äta i din takt och ge plats åt det du tycker om."),
  template("S22", "Småätande och sug", "Småätande medan användaren lagar mat", "Vill du sätta dig med något litet medan maten blir klar? Om du är hungrig går det bra att äta redan nu."),
  template("S23", "Småätande och sug", "Självrapporterat ätande vid skrivbordet", "Om det passar kan du ta med maten bort från skärmen och ge dig själv en riktig paus."),
  template("S24", "Småätande och sug", "Användaren vill göra en egen om–så-plan", "När brukar det bli svårt att välja? Fyll i en mening som känns möjlig. Om det här händer, så gör jag det här."),
  template("S25", "Småätande och sug", "På begäran efter flera liknande kvällar", "Vad skulle underlätta i kväll? En mer ordentlig middag, ett planerat kvällsmål och en lugn stund är olika möjligheter."),
  template("V01", "Vatten", "Morgon, vald vattenrutin", "Vill du ställa fram ett glas vatten till morgonen?"),
  template("V02", "Vatten", "Morgon, första vattenplanen", "Var skulle ett glas eller en flaska vara lätt att komma ihåg?"),
  template("V03", "Vatten", "Väskan packas enligt plan", "En vattenflaska i väskan kan göra det enklare att dricka när du vill."),
  template("V04", "Vatten", "Eftermiddag, valt vattenfönster", "En kort vattenpaus kan passa här. Ta några klunkar om du vill."),
  template("V05", "Vatten", "Efter lång sittperiod som användaren själv uppgett", "Vill du fylla på glaset när du ändå tar en paus?"),
  template("V06", "Vatten", "Eftermiddag, självvald kopp- eller flaskrutin", "Passar det att fylla på vatten inför resten av eftermiddagen?"),
  template("V07", "Vatten", "Före planerat träningspass", "Vill du ha vatten nära till hands under passet?"),
  template("V08", "Vatten", "Efter sparat träningspass, vattenhjälp vald", "Passet är sparat. Känn efter om du vill ha något att dricka."),
  template("V09", "Vatten", "Självvald varm dag", "Är det varmt där du är? Ha gärna vatten inom räckhåll."),
  template("V10", "Vatten", "Självvald varm dag, utomhusplan", "Om du ska vara ute en stund kan du ta med vatten och välja var du kan fylla på."),
  template("V11", "Vatten", "Vald rutin vid en måltid", "Vill du ställa fram vatten tillsammans med maten?"),
  template("V12", "Vatten", "Användaren öppnar vattenlogg med okänd status", "Vill du lägga till något du redan har druckit i dag?"),
  template("V13", "Vatten", "Användaren öppnar vyn efter uppnådd egen rutin", "Din vattenrutin är avklarad för i dag. Drick vidare när du vill eller är törstig."),
  template("V14", "Vatten", "Efter frivillig ändring av vattenrutin", "Din nya rutin är sparad. Du kan justera den när vardagen ändras."),
  template("V15", "Vatten", "När vattenrutinen varit svår att använda", "Skulle vattenrutinen passa bättre vid en annan tid?"),
  template("T01", "Träning", "Första passet, före start", "Vill du börja med fem minuter? Välj ett tempo som känns lugnt.", "Prova att gå en kort sväng eller röra dig sittande om det känns bekvämt."),
  template("T02", "Träning", "Nybörjare väljer hemmapass", "Prova ett set av en övning som känns bekväm. Därifrån kan du välja om du vill fortsätta."),
  template("T03", "Träning", "Första valda promenadtillfället", "En kort sväng i ditt tempo räknas som dagens promenad."),
  template("T04", "Träning", "Första setet avklarat", "Första setet är klart. Ta den vila du behöver."),
  template("T05", "Träning", "Vilotimern går ut", "Den valda vilotiden är slut. Fortsätt när du känner dig redo."),
  template("T06", "Träning", "Efter frivillig träningspaus", "Välj gärna den korta varianten första gången tillbaka."),
  template("T07", "Träning", "Efter paus, användaren öppnar tidigare pass", "Vill du börja med en välbekant övning och en vikt som känns lätt att hantera?", undefined, false),
  template("T08", "Träning", "Användaren överväger att flytta ett planerat pass", "Vill du korta passet, flytta det eller ta en vilodag?"),
  template("T09", "Träning", "Fullt pass sparat", "Ditt pass är sparat. Vad vill du ta med dig till nästa gång?"),
  template("T10", "Träning", "Kortare pass sparat", "Du avslutade på den nivå som passade i dag. Dina set är sparade."),
  template("T11", "Träning", "Första genomförda promenaden är registrerad", "Din första promenad är registrerad. Vill du välja nästa tillfälle medan du minns vad som passade?"),
  template("T12", "Träning", "Verifierat jämförbart repetitionsrekord", "Du gjorde fler repetitioner med samma vikt i {övning}. Passet är sparat.", undefined, false),
  template("T13", "Träning", "Användaren har upprepat samma styrkenivå", "Du har tränat på samma nivå igen. Vill du behålla upplägget nästa gång?"),
  template("T14", "Träning", "Användaren uppger smärta under passet", "Avbryt övningen om den gör ont. Du kan spara det du redan gjort och avsluta här."),
  template("T15", "Träning", "Det valda antalet träningstillfällen är uppnått", "Du har gjort veckans valda pass. Vill du behålla samma plan nästa vecka?"),
  template("R01", "Efter uppehåll eller en svår dag", "Användaren säger att dagen känts tung", "Det låter som en tung dag. Vad skulle göra resten av den lite lättare?", "Skriv ner vad som skulle göra kvällen lite enklare."),
  template("R02", "Efter uppehåll eller en svår dag", "Användaren beskriver att hen åt mer än tänkt", "Fortsätt gärna med nästa måltid enligt din vanliga rytm. Du kan ta hand om dig härifrån."),
  template("R03", "Efter uppehåll eller en svår dag", "En vald vana har missats och användaren öppnar planen", "Vill du välja nästa tillfälle eller göra vanan lite enklare?"),
  template("R04", "Efter uppehåll eller en svår dag", "Frivillig återkomst efter loggpaus", "Välkommen tillbaka. Vill du börja med det som är aktuellt i dag?"),
  template("R05", "Efter uppehåll eller en svår dag", "Användaren missade ett träningspass", "Planer kan behöva flyttas. Vilken dag skulle passa bättre?"),
  template("R06", "Efter uppehåll eller en svår dag", "Användaren känner sig efter i sin plan", "Välj en liten sak som får plats i dag. Resten kan vänta."),
  template("R07", "Efter uppehåll eller en svår dag", "Användaren uppger att matloggen känns pressande", "Vill du pausa poängvisningen ett tag? Du kan fortsätta med de delar som känns hjälpsamma.", undefined, false),
  template("R08", "Efter uppehåll eller en svår dag", "Användaren är självkritisk efter en svår dag", "Vad skulle du säga till en vän som haft samma dag? Kanske finns det något där som också kan hjälpa dig.", "Skriv en vänlig mening till dig själv."),
  template("R09", "Efter uppehåll eller en svår dag", "Användaren säger att rutinen sprack när vardagen ändrades", "Vad har förändrats? Vi kan justera planen så att den passar som vardagen ser ut nu."),
  template("R10", "Efter uppehåll eller en svår dag", "Användaren vill komma tillbaka efter flera svåra dagar", "Välj en sak som känns möjlig i morgon. En vanlig måltid, en stunds vila eller ett samtal med någon kan vara en början."),
  template("M01", "Veckosammanfattning och milstolpar", "Veckoreflektion öppnad", "Vilken stund i veckan kändes mest som du ville ha den?"),
  template("M02", "Veckosammanfattning och milstolpar", "Vald vana har bekräftade tillfällen", "Du gjorde {antal} av dina {planerade} valda tillfällen för {vana}. Vill du fortsätta med samma upplägg?"),
  template("M03", "Veckosammanfattning och milstolpar", "Veckan innehåller bekräftad träningsåterkomst", "Du kom tillbaka till ett pass efter pausen. Vad gjorde det möjligt den här gången?"),
  template("M04", "Veckosammanfattning och milstolpar", "Första egna om–så-planen sparad", "Du har valt vad du vill prova nästa gång den situationen dyker upp."),
  template("M05", "Veckosammanfattning och milstolpar", "Veckans rörelsemål uppnått", "Du genomförde dina valda rörelsetillfällen. Vilket vill du gärna göra igen?"),
  template("M06", "Veckosammanfattning och milstolpar", "Veckan har få eller inga registreringar", "Vill du berätta något från veckan eller själv välja vad du vill prova nästa vecka?"),
  template("M07", "Veckosammanfattning och milstolpar", "Återupptagen vana efter en paus", "Du tog upp {vana} igen. Vad gjorde det lättare den här gången?"),
  template("M08", "Veckosammanfattning och milstolpar", "Användaren valde kortversionen av ett planerat pass", "Du anpassade passet så att det passade din dag. Vill du ha kvar det som ett alternativ?"),
  template("M09", "Veckosammanfattning och milstolpar", "Första veckan med självvald vattenrutin", "Du har provat din vattenrutin i en vecka. Hur passade den in i vardagen?"),
  template("M10", "Veckosammanfattning och milstolpar", "Fjärde nybörjarveckan avslutad", "Du har kommit till slutet av din startperiod. Vill du fortsätta på samma nivå, göra den kortare eller ändra något?"),
  template("Å01", "Sömn och återhämtning", "Självrapporterad dålig sömn och planerat pass", "Du beskrev natten som orolig. Vill du vila eller byta dagens pass till en lugnare variant?"),
  template("Å02", "Sömn och återhämtning", "Planerad vilodag", "I dag ligger vila i din plan. Du kan låta den ta plats."),
  template("Å03", "Sömn och återhämtning", "Vald kvällsrutin", "Vill du börja varva ner med något du brukar tycka om?"),
  template("Å04", "Sömn och återhämtning", "Efter ett pass när användaren ber om återhämtningsstöd", "Hur känns kroppen efter passet? Ge dig gärna tid för mat, dryck och återhämtning under resten av dagen."),
  template("Å05", "Sömn och återhämtning", "Två självrapporterade trötta dagar, återhämtning vald", "Vill du göra nästa dag lite enklare? Du kan flytta en planerad aktivitet och ge dig själv mer utrymme för vila."),
  template("C01", "Stöd och säkerhet", "Självrapporterad hetsätning, kompensation eller upprepat mycket lågt intag som användaren bekräftat", "Om ätandet känns svårt finns det stöd att få. På 1177 kan du läsa om vart du kan vända dig eller ringa för råd.", "Öppna 1177 och läs om var du kan söka stöd."),
  template("C02", "Stöd och säkerhet", "Användaren vill skriva av sig", "Du kan ge det som hänt lite utrymme.", "Skriv en mening om vad som känns svårt just nu."),
  template("C03", "Stöd och säkerhet", "Användaren vill skriva av sig", "Du får sätta ord på det i din egen takt.", "Skriv ner vad du skulle vilja berätta för någon du litar på."),
  template("C04", "Stöd och säkerhet", "Vald rörelserutin har bockats av efter bekräftad sparning", "Din rörelserutin är markerad som klar för i dag."),
  template("C05", "Stöd och säkerhet", "Bekräftad sparad matlogg med noll eller negativt grundsaldo och tillåten matcoach", "Du kan fortsätta äta i din vanliga rytm.", undefined, false),
  template("C06", "Stöd och säkerhet", "Användaren bekräftar hunger", "Du kan äta när du känner dig hungrig.", "Välj en måltid eller ett mellanmål som är lätt att ordna."),
  template("C07", "Stöd och säkerhet", "Användaren är osäker på hunger", "Det är okej att vara osäker på vad du känner.", "Om mat känns hjälpsamt kan du välja något enkelt att äta."),
  template("C08", "Stöd och säkerhet", "Självrapporterad stress", "Du kan ta en sak i taget.", "Sätt dig bekvämt en stund och välj vad du behöver härnäst."),
  template("C09", "Stöd och säkerhet", "Självrapporterad tristess", "Du kan byta aktivitet om du vill.", "Välj en låt att lyssna på medan du känner efter vad du behöver."),
  template("C10", "Stöd och säkerhet", "Självvalt sug utan bekräftad hunger", "Du kan välja det som passar dig just nu.", "Om du vill äta, prova att lägga upp något du tycker om och sätt dig en stund."),
  template("C11", "Stöd och säkerhet", "Självvalt stöd vid svårighet att börja röra sig", "Du får välja när det passar att börja.", "Prova en bekväm rörelse sittande eller en kort sväng i ditt tempo."),
  template("C12", "Stöd och säkerhet", "Frivillig återkomst efter loggpaus", "Du kan börja där du är i dag."),
  template("C13", "Stöd och säkerhet", "Användaren bekräftar hunger", "Det finns plats för ett mellanmål eller en måltid nu.", "Titta vad du har hemma som du tycker om och kan ta fram lätt."),
  template("C14", "Stöd och säkerhet", "Efter en svår dag", "Du får göra resten av dagen enkel.", "Välj en vardaglig sak som känns möjlig, till exempel en måltid, vila eller ett samtal."),
  template("C15", "Stöd och säkerhet", "Rörelsestöd när användaren redan har rört sig eller rapporterat dålig sömn", "Det går bra att låta kroppen återhämta sig i dag.", "Välj en stunds vila eller planera ett nytt tillfälle när det passar."),
  template("C16", "Stöd och säkerhet", "Svårt att komma igång med rörelse utan uppgift om trötthet eller genomförd rörelse", "Det räcker att välja ett tillfälle som känns hanterbart.", "Skriv ner när en kort sväng eller rörelse sittande skulle passa."),
];

export const COACH_TEXT_BY_ID = new Map(COACH_TEXTS.map((message) => [message.id, message]));

export function coachReviewExport() {
  return COACH_TEXTS.filter(({ reviewed }) => !reviewed);
}
