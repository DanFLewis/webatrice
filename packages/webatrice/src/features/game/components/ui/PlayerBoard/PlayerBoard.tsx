import { createPortal } from 'react-dom';
import type { DrawFlight } from './useDrawFlights';
import { useTranslation } from 'react-i18next';

import Battlefield from '../../battlefield/Battlefield/Battlefield';
import { DragSelectionCount } from '../../SelectionCount/SelectionCount';
import BattlefieldCardMenu from '../../context-menus/SeatCardMenus/BattlefieldCardMenu';
import HandCardMenu from '../../context-menus/SeatCardMenus/HandCardMenu';
import PileCardMenu from '../../context-menus/SeatCardMenus/PileCardMenu';
import StackCardMenu from '../../context-menus/SeatCardMenus/StackCardMenu';
import PlayerInfoPanel from '../../right-sidebar/PlayerInfoPanel/PlayerInfoPanel';
import HandTray from '../../BoardTray/HandTray';
import { useBoardTrayHost } from '../../BoardTray/BoardTrayContext';
import { TRAY_CARD_HEIGHT_VAR, TRAY_CARD_WIDTH_VAR } from '../../BoardTray/BoardTray';
import HandZone from '../HandZone/HandZone';
import { CARD_BACK_URL, CARD_CORNER_RADIUS, CARD_HEIGHT, CARD_WIDTH } from '../SeatCard/cardSize';
import { SeatDragGhost } from '../SeatDragContext';
import { useSharedStackActive } from '../SharedStack/SharedStackContext';
import StackColumn from '../StackColumn/StackColumn';
import type { PlayerCardViewModel } from './playerBoard.types';
import PendingTargetArrows from './PendingTargetArrows';
import ManaChoiceDialog from './ManaChoiceDialog';
import SagaBanner from './SagaBanner';
import LandSearchBanner from './LandSearchBanner';
import CounterManipulationBanner from './CounterManipulationBanner';
import InteractionSpellBanner from './InteractionSpellBanner';
import EnchantressPayoffBanner from './EnchantressPayoffBanner';
import { PlayerSeatProvider } from './PlayerSeatContext';
import SeatDragGhostCards from './SeatDragGhostCards';
import { usePlayerSeat, type PlayerSeatProps } from './usePlayerSeat';
import { MARQUEE_BORDER, MARQUEE_FILL } from '../seatColors/seatColors';

function PlayerBoard(props: PlayerSeatProps) {
  const controller = usePlayerSeat(props);
  const { t } = useTranslation();
  const trayHost = useBoardTrayHost();
  const sharedStack = useSharedStackActive();
  const {
    DRAW_ANIMATION_MS,
    activeManaChoice,
    boxRef,
    cardMetaByName,
    chooseManaColor,
    counterManipulation,
    dismissAllManaChoices,
    dismissManaChoice,
    enchantressPayoffs,
    flights,
    handPlacement,
    interactionSpells,
    isActive,
    landSearch,
    marquee,
    name,
    onPointerDownBox,
    pendingManaChoiceCount,
    playerId,
    saga,
    seatDrag,
    seatGrid,
    seatPending,
  } = controller;

  return (
    <PlayerSeatProvider value={controller}>
      <div
        ref={boxRef}
        role="region"
        aria-label={t('PlayerBoard.seat', { name })}
        onPointerDown={onPointerDownBox}
        className={[
          'h-full min-h-0 rounded-lg border overflow-hidden bg-bg-surface/60 backdrop-blur-sm board-motion transition-shadow select-none',
          isActive ? 'border-accent' : 'border-border-subtle',
        ].join(' ')}
        style={{
          display: 'grid',
          ...seatGrid.template,
          // Stronger accent glow than shadow-glow when it's this player's turn.
          boxShadow: isActive
            ? '0 0 28px 0 rgb(var(--accent-primary) / 0.5), 0 0 10px 0 rgb(var(--accent-primary) / 0.35)'
            : undefined,
        }}
      >
        <PlayerInfoPanel />

        {!sharedStack && <StackColumn />}

        <Battlefield />

        {handPlacement === 'inline' && <HandZone />}

        {handPlacement === 'tray' && trayHost && createPortal(<HandTray />, trayHost)}

        {/* Draw animations — a card back tweens from the library rect
          (rotated to match the sideways pile) to the hand rect (upright)
          each time Redux hand count grows. Purely visual: the drawn
          card is already in Redux; this just adds the "flight" polish. */}
        {flights.length > 0 &&
        createPortal(
          <>
            {flights.map((f) => {
              return (
                <img
                  key={f.id}
                  src={CARD_BACK_URL}
                  alt=""
                  draggable={false}
                  className="shadow-glow"
                  style={drawFlightStyle(f, DRAW_ANIMATION_MS, handPlacement === 'tray')}
                />
              );
            })}
          </>,
          document.body,
        )}

        {/* Marquee selection rectangle. Fixed-position overlay so it can
          straddle scrollable containers without clipping. */}
        {marquee &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: Math.min(marquee.x1, marquee.x2),
              top: Math.min(marquee.y1, marquee.y2),
              width: Math.abs(marquee.x2 - marquee.x1),
              height: Math.abs(marquee.y2 - marquee.y1),
              border: MARQUEE_BORDER,
              background: MARQUEE_FILL,
              pointerEvents: 'none',
              zIndex: 275,
            }}
          >
            <DragSelectionCount band={marquee} count={marquee.count} />
          </div>,
          document.body,
        )}

        {seatPending && <PendingTargetArrows playerId={playerId} pending={seatPending} />}

        <BattlefieldCardMenu />

        <PileCardMenu />

        <HandCardMenu />

        <StackCardMenu />

        {activeManaChoice && (
          <ManaChoiceDialog
            choice={activeManaChoice}
            remainingCount={pendingManaChoiceCount}
            onChoose={chooseManaColor}
            onDismiss={dismissManaChoice}
            onDismissAll={dismissAllManaChoices}
          />
        )}

        <SagaBanner
          readAhead={saga.activeReadAhead}
          notices={saga.sagaNotices}
          handCards={saga.sagaHandCards}
          graveyardCards={saga.sagaGraveyardCards}
          ownBattlefieldCards={saga.sagaOwnBattlefieldCards}
          cardMetaByName={cardMetaByName}
          onChooseReadAhead={saga.chooseReadAheadChapter}
          onDismissReadAhead={saga.dismissReadAhead}
          onResolveChapter={saga.resolveSagaChapter}
          onPickHandCard={saga.pickHandCard}
          onPickGraveyardCard={saga.pickGraveyardCard}
          onShuffleGraveyardSelection={saga.shuffleGraveyardSelection}
          onPickBattlefieldCards={saga.pickBattlefieldCards}
          onPickCopyLore={saga.pickCopyLore}
          onPickNumberValue={saga.pickNumberValue}
          onSubmitCardName={saga.submitCardName}
          onConfirmMedomaiDraw={saga.confirmMedomaiDraw}
          onConfirmAkroanDeaths={saga.confirmAkroanDeaths}
          onSkipInteraction={saga.skipInteraction}
          onSacrifice={saga.sacrificeSaga}
          onTransform={saga.transformSaga}
          onDismissNotice={saga.dismissSagaNotice}
        />

        <LandSearchBanner
          prompt={landSearch.activePrompt}
          ownCards={landSearch.ownCards}
          revealedLibraryCards={landSearch.revealedLibraryCards}
          cardMetaByName={cardMetaByName}
          onCrackFetchland={landSearch.crackFetchland}
          onStartRamp={landSearch.startRampFromStack}
          onConfirmSearch={landSearch.confirmLandSearch}
          onFailToFind={landSearch.failToFind}
          onConfirmPlazaProtect={landSearch.confirmPlazaProtect}
          onDismiss={landSearch.dismissPrompt}
        />

        <CounterManipulationBanner
          prompt={counterManipulation.activePrompt}
          ownCards={counterManipulation.ownCards}
          graveyardCards={counterManipulation.graveyardCards}
          cardMetaByName={cardMetaByName}
          onConfirmSatsukiLore={counterManipulation.confirmSatsukiLore}
          onChooseTapSubAbility={counterManipulation.chooseTapSubAbility}
          onPickPowerConduitSource={counterManipulation.pickPowerConduitSource}
          onPickPowerConduitDest={counterManipulation.pickPowerConduitDest}
          onPickGoldberryPull={counterManipulation.pickGoldberryPull}
          onPickGoldberryPush={counterManipulation.pickGoldberryPush}
          onConfirmHexParasite={counterManipulation.confirmHexParasite}
          onConfirmThrullRemove={counterManipulation.confirmThrullRemove}
          onConfirmThrullExtort={counterManipulation.confirmThrullExtort}
          onPickOakaDraw={counterManipulation.pickOakaDraw}
          onPickScholarSearch={counterManipulation.pickScholarSearch}
          onPickSigurdBoast={counterManipulation.pickSigurdBoast}
          onPickSigurdTriggerCreature={counterManipulation.pickSigurdTriggerCreature}
          onPickSatsukiReturn={counterManipulation.pickSatsukiReturn}
          onPickXavierPopulateSource={counterManipulation.pickXavierPopulateSource}
          onPickXavierPopulateCopy={counterManipulation.pickXavierPopulateCopy}
          onPickXavierProliferateSacrifice={counterManipulation.pickXavierProliferateSacrifice}
          onConfirmClockspinning={counterManipulation.confirmClockspinning}
          onConfirmProliferate={counterManipulation.confirmProliferate}
          onConfirmRipplesPhaseOut={counterManipulation.confirmRipplesPhaseOut}
          onDismiss={counterManipulation.dismissCounterPrompt}
        />

        <InteractionSpellBanner
          prompt={interactionSpells.activePrompt}
          ownStackCards={interactionSpells.ownStackCards}
          onResolveHeroic={interactionSpells.resolveHeroicIntervention}
          onTargetOpponent={interactionSpells.targetOpponentCounterspell}
          onResolveOpponent={interactionSpells.resolveOpponentCounterspell}
          onCounterOwn={interactionSpells.counterOwnSpell}
          onDismiss={interactionSpells.dismissPrompt}
        />

        <EnchantressPayoffBanner
          prompt={enchantressPayoffs.activePrompt}
          suspendedResurgent={enchantressPayoffs.suspendedResurgent}
          tomProtected={enchantressPayoffs.tomProtected}
          ownCards={enchantressPayoffs.ownCards}
          graveyardCards={enchantressPayoffs.graveyardCards}
          revealedLibraryCards={enchantressPayoffs.revealedLibraryCards}
          cardMetaByName={cardMetaByName}
          onResolveEnchantmentETB={enchantressPayoffs.resolveEnchantmentETB}
          onResolveSagaFinalPayoffs={enchantressPayoffs.resolveSagaFinalPayoffs}
          onExecuteTomCascade={enchantressPayoffs.executeTomCascade}
          onResolveNarciSacrifice={enchantressPayoffs.resolveNarciSacrifice}
          onCreateSmotheringTreasures={enchantressPayoffs.createSmotheringTreasures}
          onStartEivorMill={enchantressPayoffs.startEivorMill}
          onConfirmEivorPick={enchantressPayoffs.confirmEivorPick}
          onStartTerraMill={enchantressPayoffs.startTerraMill}
          onConfirmTerraPick={enchantressPayoffs.confirmTerraPick}
          onConfirmUtopiaSprawl={enchantressPayoffs.confirmUtopiaSprawl}
          onConfirmTerraTrance={enchantressPayoffs.confirmTerraTrance}
          onConfirmReplenish={enchantressPayoffs.confirmReplenish}
          onCastSuspendedResurgent={enchantressPayoffs.castSuspendedResurgent}
          onConfirmDanceOfTheManse={enchantressPayoffs.confirmDanceOfTheManse}
          onDismiss={enchantressPayoffs.dismissPrompt}
        />

        {/* Drag ghost — a floating copy of the dragged card(s) tracking the
          pointer. Group drags stack the cards with a small diagonal offset
          so the count is visible without hiding the top card. Only shows
          after the pointer crosses the movement threshold, so a click
          without motion never flashes the ghost.
          Library is a HiddenZone: the server's positional cardId (0 =
          top of ITS shuffle) is authoritative, and the client's local
          mock shuffle can't be matched to it. Showing the local top's
          face here would mislead the user into thinking THAT specific
          card is being moved — so library-source drags render a card
          back instead, matching the pile visualization. */}
        {seatDrag &&
        createPortal(
          <div style={handPlacement === 'tray' && seatDrag.zone === 'hand' ? TRAY_CARD_SIZE_VARS : undefined}>
            <SeatDragGhost>
              {(origin) =>
                <SeatDragGhostCards
                  cards={seatDrag.cards as readonly PlayerCardViewModel[]}
                  zone={seatDrag.zone}
                  lent={seatDrag.lenderPlayerId !== undefined}
                  origin={origin}
                />}
            </SeatDragGhost>
          </div>,
          document.body,
        )}
      </div>
    </PlayerSeatProvider>
  );
}

export default PlayerBoard;

const TRAY_CARD_SIZE_VARS = {
  '--card-width': `var(${TRAY_CARD_WIDTH_VAR}, ${CARD_WIDTH})`,
  '--card-height': `var(${TRAY_CARD_HEIGHT_VAR}, ${CARD_HEIGHT})`,
} as React.CSSProperties;

function drawFlightStyle(f: DrawFlight, DRAW_ANIMATION_MS: number, traySized: boolean): React.CSSProperties {
  const style: React.CSSProperties = {
    position: 'fixed',
    width: traySized ? `var(${TRAY_CARD_WIDTH_VAR}, ${CARD_WIDTH})` : CARD_WIDTH,
    height: traySized ? `var(${TRAY_CARD_HEIGHT_VAR}, ${CARD_HEIGHT})` : CARD_HEIGHT,
    borderRadius: CARD_CORNER_RADIUS,
    transition:
      `left ${DRAW_ANIMATION_MS}ms ease-out, top ${DRAW_ANIMATION_MS}ms ease-out, `
      + `transform ${DRAW_ANIMATION_MS}ms ease-out`,
    pointerEvents: 'none',
    zIndex: 200,
    willChange: 'left, top, transform',
  };
  if (!f.landed) {
    style.left = f.from.left + f.from.width / 2;
    style.top = f.from.top + f.from.height / 2;
    style.transform = 'translate(-50%, -50%) rotate(-90deg)';
  } else {
    style.left = f.to.left + f.to.width / 2;
    style.top = f.to.top + f.to.height / 2;
    style.transform = 'translate(-50%, -50%) rotate(0deg)';
  }
  return style;
}
