import SessionPanel from '../components/session/SessionPanel';
import StatsOverview from '../components/stats/StatsOverview';

/**
 * YKS27: oturum başlatma ve istatistik tek sayfada. Üstte eylem (başlat /
 * süren sayaç), altında o çalışmaların birikmiş hâli. İkisi kardeş bileşen;
 * sayacın her saniyelik güncellemesi istatistiği yeniden çizmez.
 */
export default function Home() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-10">
      <SessionPanel />
      <StatsOverview />
    </div>
  );
}
