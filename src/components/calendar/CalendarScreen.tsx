import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { useTheme } from '../../store/useThemeStore';
import { useCalendar } from '../../hooks/useCalendar';
import { useCalendarSync } from '../../hooks/useCalendarSync';
import { CalendarView } from './CalendarView';
import { LayerToggle }  from './LayerToggle';
import { BREAKPOINTS }  from '../../constants/theme';

export function CalendarScreen() {
  const t      = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= BREAKPOINTS.tablet;

  const {
    layers, visibleLayers, loading,
    activeYear, activeMonth, setActiveMonth,
    selectedDate, setSelectedDate, eventsForDate,
    createLayer, toggleLayerVisibility, deleteLayer,
    createEvent, updateEvent, deleteEvent,
    dotMap,
  } = useCalendar();

  const { syncLayerEvents } = useCalendarSync();

  return (
    <View style={[styles.root, { backgroundColor: t.bgPrimary }]}>
      {/* Calendar layers sidebar */}
      <LayerToggle
        layers={layers}
        onToggle={toggleLayerVisibility}
        onDelete={deleteLayer}
        onCreate={createLayer}
        onSyncLayer={syncLayerEvents}
      />

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: t.bgPanelBorder }]} />

      {/* Month calendar + day panel */}
      <CalendarView
        activeYear={activeYear}
        activeMonth={activeMonth}
        selectedDate={selectedDate}
        dotMap={dotMap}
        layers={layers}
        eventsForDate={eventsForDate}
        onSelectDate={setSelectedDate}
        onMonthChange={setActiveMonth}
        onCreateEvent={createEvent}
        onUpdateEvent={updateEvent}
        onDeleteEvent={deleteEvent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex:          1,
    flexDirection: 'row',
  },
  divider: {
    width: 1,
  },
});

export default CalendarScreen;
