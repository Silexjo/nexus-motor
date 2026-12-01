"use client";

import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/Shell";
import { useStore, type ThemePref } from "@/lib/store";

const THEMES: { id: ThemePref; label: string; icon: string }[] = [
  { id: "light", label: "Clair", icon: "Sun" },
  { id: "dark", label: "Sombre", icon: "Moon" },
  { id: "auto", label: "Auto", icon: "Settings" },
];

export default function ParametresPage() {
  const { prefs, setPrefs, resetDemo } = useStore();
  return (
    <>
      <PageHeader title="Paramètres" />
      <div className="pad" style={{ marginTop: 24, maxWidth: 820 }}>
        <section className="card">
          <div className="card-b">
            <div className="set-row">
              <div>
                <strong>Thème</strong>
                <p>Le thème clair est le thème par défaut. Le mode sombre reste disponible.</p>
              </div>
              <div className="seg" role="group" aria-label="Thème">
                {THEMES.map((t) => (
                  <button key={t.id} aria-pressed={prefs.theme === t.id} onClick={() => setPrefs({ theme: t.id })}>
                    <Icon name={t.icon} size={16} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="set-row">
              <div>
                <strong>Mode tactile atelier</strong>
                <p>Agrandit les boutons et les zones de saisie pour une utilisation avec des gants.</p>
              </div>
              <button
                className="switch"
                role="switch"
                aria-checked={prefs.touch}
                aria-label="Mode tactile atelier"
                onClick={() => setPrefs({ touch: !prefs.touch })}
              >
                <span className="track" />
              </button>
            </div>
            <div className="set-row">
              <div>
                <strong>Données de démonstration</strong>
                <p>Remet les véhicules d&apos;exemple. Vos ajouts de cette session seront effacés.</p>
              </div>
              <button className="btn btn-secondary" onClick={resetDemo}>
                <Icon name="RotateCcw" size={16} />
                Réinitialiser
              </button>
            </div>
          </div>
        </section>
        <div className="notice">
          <Icon name="Info" size={18} />
          <div>
            Version de démonstration : les données sont fictives et restent uniquement sur cet appareil. La connexion
            des utilisateurs et la base de données partagée arrivent dans les prochaines phases.
          </div>
        </div>
      </div>
    </>
  );
}
