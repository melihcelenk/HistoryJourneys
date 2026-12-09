import { type Dialog, useAppStore } from '../app/store';
import { CommandBar } from './CommandBar';
import { Icon } from './Icon';
import { ConceptDialog } from './dialogs/ConceptDialog';
import { FigurePickerDialog } from './dialogs/FigurePickerDialog';
import { AboutDialog, SettingsDialog } from './dialogs/InfoDialogs';
import { QuizDialog } from './dialogs/QuizDialog';
import { RelationGraphDialog } from './dialogs/RelationGraphDialog';
import { MapStage } from './MapStage';
import { RoutePanel } from './RoutePanel';
import { RouteHeader } from './RouteHeader';
import { TopBar } from './TopBar';
import { useUiSounds } from './useUiSounds';

function ActiveDialog({ dialog }: { dialog: Dialog }) {
  switch (dialog.kind) {
    case 'picker':
      return <FigurePickerDialog key={dialog.slot} slot={dialog.slot} />;
    case 'concept':
      return <ConceptDialog concept={dialog.concept} />;
    case 'relations':
      return <RelationGraphDialog key={dialog.figure} figure={dialog.figure} />;
    case 'quiz':
      return <QuizDialog />;
    case 'about':
      return <AboutDialog />;
    case 'settings':
      return <SettingsDialog />;
    default: {
      // A new kind of dialog must be handled here; the compiler reports it on this line.
      const unhandled: never = dialog;
      throw new Error(`Unhandled dialog: ${JSON.stringify(unhandled)}`);
    }
  }
}

/** On a phone: one tap between the card and the map, which each fill the screen. Wide screens show both and hide it. */
function PhoneViewSwitch() {
  const phoneView = useAppStore((state) => state.phoneView);
  const setPhoneView = useAppStore((state) => state.setPhoneView);
  const toMap = phoneView === 'card';
  return (
    <button type="button" className="phone-switch" data-testid="phone-switch" onClick={() => setPhoneView(toMap ? 'map' : 'card')}>
      <Icon name={toMap ? 'map' : 'details'} />
      {toMap ? 'Harita' : 'Kart'}
    </button>
  );
}

/** The single screen of the game: the map as the stage, with panels over it (FR-29). */
export function GameScreen() {
  useUiSounds();
  const dialog = useAppStore((state) => state.dialog);
  const phoneView = useAppStore((state) => state.phoneView);
  return (
    <div className="game" data-phone-view={phoneView}>
      <MapStage />
      <TopBar />
      <main className="panel">
        <RouteHeader />
        <div className="panel__scroll scroll">
          <RoutePanel />
        </div>
      </main>
      <PhoneViewSwitch />
      <CommandBar />
      {dialog && <ActiveDialog dialog={dialog} />}
    </div>
  );
}
