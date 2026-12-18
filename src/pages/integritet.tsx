import { ChevronLeft } from 'lucide-react';
import { useRouter } from '@/lib/navigation';
import { PRIVACY_POLICY_VERSION } from '@/lib/privacy';

// Draft policy: needs legal review before public launch.
export default function PrivacyPolicyPage() {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-5 py-6">
        <button onClick={() => router.back()} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
          <ChevronLeft className="h-4 w-4" /> Tillbaka
        </button>
        <h1 className="text-title font-semibold tracking-tight mb-1">Integritetspolicy</h1>
        <p className="text-xs text-muted-foreground mb-6">Version {PRIVACY_POLICY_VERSION}</p>

        <div className="space-y-5 text-sm leading-relaxed">
          <section>
            <h2 className="font-semibold mb-1">Vem ansvarar för dina uppgifter?</h2>
            <p>Vibogruppen är personuppgiftsansvarig för Viktio. Frågor om dina uppgifter skickar du till oscar@vibogruppen.se.</p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Vilka uppgifter behandlar vi?</h2>
            <p>
              E-post, namn, kön, födelsedatum, längd, vikt, mått, mål, matdagbok, träning, sömn, vatten, humör och vanor
              som du själv registrerar. Under ett utepass kan du dela din plats för att Viktio ska kunna spara rutten.
              Uppgifter om hälsa är känsliga personuppgifter och behandlas bara med ditt uttryckliga samtycke.
            </p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Apple Hälsa och Health Connect</h2>
            <p>
              Om du aktiverar import hämtar Viktio de uppgifter du har valt att dela. Steg, viktmätningar och aktiv energi
              kan hämtas för de senaste sju dagarna. Viktio sparar dagliga stegtotaler, viktmätningar och beräknad
              aktivitet på sin egen server i Sverige för att visa din historik och utveckling.
              I den här versionen kan Viktio läsa de här uppgifterna och skriver inga uppgifter till Apple Hälsa eller
              Health Connect. Vi säljer aldrig hälsodata och använder dem aldrig för reklam eller marknadsföring.
            </p>
            <p className="mt-2">
              Du kan stänga av varje import i din Viktio-profil eller återkalla behörigheter direkt i Apple Hälsa
              eller Health Connect. Tidigare importerade uppgifter finns kvar i Viktio tills du tar bort dem eller raderar kontot.
            </p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Sömnmätning</h2>
            <p>Nattläget använder telefonens rörelse för att uppskatta sömntid och sömnfaser. Om du själv aktiverar mikrofonen beräknas en ljudnivå per mätfönster samt tider, nivåer och antal ljudtoppar som kan vara snarkning, prat eller andra ljud. Inget ljud spelas in, sparas eller skickas till servern. Uppskattade faser, ljudnivåer, ljudtoppar och dina morgonnoteringar sparas på vår server och ingår i din dataexport. En lokal kopia används för att återställa en avbruten natt och tas bort från enheten när natten har avslutats och sparats. Mätningen pausas när appen lämnar förgrunden. Resultaten är inte medicinska mätningar.</p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Varor som du lägger till</h2>
            <p>
              När du lägger till en ny vara delas namn, märke, streckkod, förpackningsbild och näringsvärden med alla
              som använder Viktio. Ditt namn visas inte. Varan finns kvar i den gemensamma databasen även om du raderar
              ditt konto, men kopplingen till dig tas bort. Fotografera bara förpackningen.
            </p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Varför?</h2>
            <p>För att räkna ut dina poäng och mål, visa din utveckling och ge dig råd i appen. Vi säljer aldrig dina uppgifter och använder dem inte för reklam.</p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Var lagras uppgifterna?</h2>
            <p>På vår egen server i Sverige. Uppgifterna sparas så länge du har ett konto.</p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Dina rättigheter</h2>
            <p>
              Du kan när som helst exportera all din data eller radera ditt konto under Profil → Konto och integritet.
              Du kan också återkalla ditt samtycke genom att radera kontot, begära rättelse och klaga hos Integritetsskyddsmyndigheten (IMY).
            </p>
          </section>
          <section>
            <h2 className="font-semibold mb-1">Inte medicinsk rådgivning</h2>
            <p>Viktio ger allmänna råd om kost, träning och livsstil och ersätter inte vård. Kontakta vården vid sjukdom, graviditet eller ätstörningsproblematik.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
