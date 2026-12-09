import { useEffect, useState } from "react";
import { View } from "react-native";

import FloatingSheet from "../../../../components/FloatingSheet";
import MultiRangeSlider from "../../../../components/RangeSliderTwoWay";
import {
  OptionList,
  SheetFooter,
  SheetListRow,
} from "../../Jobs/molecules/JobOptionSheet";

/**
 * Events header filter (tune button). Client (Dec 3): the old CustomModal
 * card was not the latest modal and swapped its steps instantly. Now the
 * latest filter sheet — the same FloatingSheet as Figma Matching/Jobs ›
 * "Filters-Job-Marketplace" (8265:4684): "Filters" / "Find the perfect fit
 * for you!", 48pt rows with chevron_right (picked value on the right),
 * footer Clear All + Confirm. A row swaps the same card to its step (Sort By
 * / Distance / Date) through `stepKey`, so the card springs to the new
 * height and fades the step in instead of jumping.
 *
 * Filter values / props are unchanged (sortBy, distanceRange [min, max] km,
 * date label), so Event/index.js and the events API stay as they were.
 */
const SORT_OPTIONS = [
  { label: "Latest", value: "latest" },
  { label: "Lowest To Highest Price", value: "priceLowToHigh" },
  { label: "Highest To Lowest Price", value: "priceHighToLow" },
];
const DATE_OPTIONS = [
  "Within A Day",
  "Within 3 Days",
  "Within 7 Days",
  "Within 2 Weeks",
  "Within A Month",
];
const DEFAULT_DISTANCE = [0, 100];

const STEPS = {
  sort: { title: "Sort By", subtitle: "Find all options below:" },
  distance: { title: "Distance", subtitle: "Find the perfect fit for you!" },
  date: { title: "Date", subtitle: "Find all options below:" },
};

const sortLabel = (v) => SORT_OPTIONS.find((o) => o.value === v)?.label || "";

const FilterModal = ({ isVisible, onModalClose, onApplyFilters, activeFilters }) => {
  const [step, setStep] = useState(null); // null = main list
  const [sortBy, setSortBy] = useState(null);
  const [distanceRange, setDistanceRange] = useState(null);
  const [date, setDate] = useState(null);
  // the slider's working value while the Distance step is open
  const [distanceDraft, setDistanceDraft] = useState(DEFAULT_DISTANCE);

  // every opening starts from the applied filters, on the main list
  useEffect(() => {
    if (!isVisible) return;
    setStep(null);
    setSortBy(activeFilters?.sortBy ?? null);
    setDistanceRange(activeFilters?.distanceRange ?? null);
    setDate(activeFilters?.date ?? null);
  }, [isVisible]); // eslint-disable-line react-hooks/exhaustive-deps

  // the parent clears a filter from its chips
  useEffect(() => {
    if (!activeFilters) return;
    setSortBy(activeFilters.sortBy ?? null);
    setDistanceRange(activeFilters.distanceRange ?? null);
    setDate(activeFilters.date ?? null);
  }, [activeFilters]);

  const apply = (next) => {
    onApplyFilters?.(next);
    onModalClose?.();
  };

  const openStep = (key) => {
    if (key === "distance") setDistanceDraft(distanceRange || DEFAULT_DISTANCE);
    setStep(key);
  };

  const current = step ? STEPS[step] : null;

  const renderStep = () => {
    if (step === "sort") {
      return (
        <>
          <OptionList
            options={SORT_OPTIONS}
            selected={sortBy}
            // radio list: tapping the picked option clears it
            onToggle={(v) => setSortBy((cur) => (cur === v ? null : v))}
          />
          <SheetFooter onClear={() => setSortBy(null)} onConfirm={() => setStep(null)} />
        </>
      );
    }
    if (step === "date") {
      return (
        <>
          <OptionList
            options={DATE_OPTIONS}
            selected={date}
            onToggle={(v) => setDate((cur) => (cur === v ? null : v))}
          />
          <SheetFooter onClear={() => setDate(null)} onConfirm={() => setStep(null)} />
        </>
      );
    }
    // distance
    return (
      <>
        <View>
          <MultiRangeSlider
            min={0}
            max={100}
            unit="km"
            initialValues={distanceDraft}
            onValuesChange={(vals) => setDistanceDraft(vals)}
          />
        </View>
        <SheetFooter
          onClear={() => {
            setDistanceRange(null);
            setStep(null);
          }}
          onConfirm={() => {
            setDistanceRange(distanceDraft);
            setStep(null);
          }}
        />
      </>
    );
  };

  return (
    <FloatingSheet
      visible={isVisible}
      // close on a step goes back to the main list (as the Jobs filters)
      onDismiss={step ? () => setStep(null) : onModalClose}
      title={current ? current.title : "Filters"}
      subtitle={current ? current.subtitle : "Find the perfect fit for you!"}
      closeIconSize={16}
      closeIconColor="muted"
      subtitleTrim={-4.9}
      stepKey={step || "main"}
    >
      {current ? (
        renderStep()
      ) : (
        <>
          <View>
            <SheetListRow label="Sort By" trailing="chevron" value={sortLabel(sortBy)} onPress={() => openStep("sort")} />
            <SheetListRow
              label="Distance"
              trailing="chevron"
              value={distanceRange ? `${distanceRange[0]}–${distanceRange[1]} km` : ""}
              onPress={() => openStep("distance")}
            />
            <SheetListRow label="Date" trailing="chevron" value={date || ""} onPress={() => openStep("date")} />
          </View>
          <SheetFooter
            onClear={() => apply({ sortBy: null, distanceRange: null, date: null })}
            onConfirm={() => apply({ sortBy, distanceRange, date })}
          />
        </>
      )}
    </FloatingSheet>
  );
};

export default FilterModal;
