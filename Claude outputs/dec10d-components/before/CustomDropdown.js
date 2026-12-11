import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View
} from "react-native";

import CustomText from "./CustomText";
import EmptyState from "./EmptyState";
import FloatingSheet from "./FloatingSheet";
import ErrorComponent from "./ErrorComponent";
import Icons from "./Icons";

import fonts from "../assets/fonts";
import { COLORS } from "../utils/COLORS";
import CustomInput from "./CustomInput";
import { useTheme } from "../contexts/ThemeContext";
import SearchInput from "./SearchInput";

const PAGE_SIZE = 20;

const CustomDropdown = ({
  data,
  value,
  setValue,
  showIcon,
  placeholder,
  error,
  withLabel,
  disabled,
  isSearch = false,
  errorMess,
  isError,
  errorColor,
  cardInfo,
  marginBottom,
  marginTop,
  onPress,
  modalTitle = "Select Option",
  isColor,
  colorBg,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [text, setText] = useState("");
  const [displayData, setDisplayData] = useState([]);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const dataList = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const [filteredData, setFilteredData] = useState(dataList);
  const [showSuccessColor, setShowSuccessColor] = useState(false);
  const [prevError, setPrevError] = useState(error);
  const { colors } = useTheme();

  useEffect(() => {
    if (value) {
      if (value._id) {
        setText(value.title);
      } else if (typeof value === "string") {
        setText(value);
      }
    } else {
      setText("");
    }
  }, [value]);

  useEffect(() => {
    if (!dataList || dataList.length === 0) {
      if (filteredData.length !== 0) setFilteredData([]);
      return;
    }

    if (searchText.trim() === "") {
      // Use memoized dataList to avoid unnecessary state updates
      if (filteredData !== dataList) setFilteredData(dataList);
    } else {
      const lowerSearch = searchText.toLowerCase();
      const filtered = dataList.filter((item) => {
        if (!item) return false;
        const title = item._id ? item.title : item;
        return (
          typeof title === "string" && title.toLowerCase().includes(lowerSearch)
        );
      });
      setFilteredData(filtered);
    }
    setPage(1);
  }, [searchText, dataList]);

  useEffect(() => {
    if (isModalVisible) {
      setDisplayData(filteredData.slice(0, PAGE_SIZE));
      setPage(1);
    }
  }, [isModalVisible, filteredData]);

  useEffect(() => {
    if (prevError && !error && !isError) {
      setShowSuccessColor(true);
      const timer = setTimeout(() => {
        setShowSuccessColor(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
    setPrevError(error);
  }, [error, isError]);

  const loadMoreData = () => {
    if (page * PAGE_SIZE >= filteredData.length) return;

    const nextPage = page + 1;
    const newData = filteredData.slice(0, nextPage * PAGE_SIZE);
    setDisplayData(newData);
    setPage(nextPage);
  };

  const openModal = () => {
    setIsModalVisible(true);
    setSearchText("");
  };

  const closeModal = () => {
    setIsModalVisible(false);
  };

  const selectOption = (option) => {
    if (!option) return;

    if (option._id) {
      setValue(option);
      setText(option.title);
    } else {
      setValue(option);
      setText(option);
    }
    setIsModalVisible(false);
  };

  const renderItem = ({ item }) => {
    if (!item) return null;

    const itemText = item._id ? item.title : item;
    const isSelected =
      value && ((value._id && value._id === item._id) || value === item);

    return (
      <TouchableOpacity
        style={[styles.modalItem, isSelected && styles.selectedItem]}
        onPress={() => selectOption(item)}
        activeOpacity={0.6}
      >
        <CustomText
          label={itemText || ""}
          fontSize={16}
          fontFamily={fonts.medium}
          color={isSelected ? COLORS.buttonColor : COLORS.white}
          style={{ flex: 1 }}
        />
        <Icons
          family="MaterialCommunityIcons"
          name={isSelected ? "radiobox-marked" : "radiobox-blank"}
          size={24}
          color={isSelected ? COLORS.buttonColor : COLORS.gray2}
        />
      </TouchableOpacity>
    );
  };

  return (
    <View>
      {/* Figma "Bar-de-recherche" select field (Publish-A-Post 2257:2685,
          Profile 2264:762): 56 tall, r12, white 4 %, pad 12 · label Medium 12
          @64 % uppercase → 10 → value Medium 16 · expand_more 24 @64 %.
          Client (Dec 3): the old field drew a 1pt translucent border over a
          translucent fill (an outline + a glitch at the corners) and was 50
          tall — not the same box as the other fields. One fill, no border
          (a red border only for an error). */}
      <TouchableOpacity
        activeOpacity={0.6}
        style={[
          styles.field,
          {
            // Figma: the info line sits 6 under its field
            marginBottom: error ? 5 : cardInfo ? 6 : marginBottom ?? 15,
            marginTop,
            backgroundColor:
              error || isError
                ? "#EE10450A"
                : showSuccessColor
                ? "#64CD750A"
                : colors.surfaceAlt,
          },
          (error || isError || showSuccessColor) && {
            borderWidth: 1,
            borderColor: error || isError ? "#EE1045CC" : "#64CD75",
          },
        ]}
        onPress={onPress ? onPress : openModal}
        disabled={disabled}
      >
        <View style={styles.fieldColumn}>
          {withLabel && (
            <CustomText
              label={withLabel}
              fontFamily={fonts.medium}
              fontSize={12}
              textTransform={"uppercase"}
              numberOfLines={1}
              color={
                error || isError
                  ? "#EE1045CC"
                  : showSuccessColor
                  ? "#64CD75"
                  : colors.textSecondary
              }
              // cap-trimmed to the Figma 8pt text box
              marginTop={(8 - 12 * 1.4) / 2}
              marginBottom={(8 - 12 * 1.4) / 2}
            />
          )}

          <View style={styles.valueRow}>
            <CustomText
              label={text || value?.title || value || placeholder || ""}
              color={
                error || isError
                  ? "#EE1045"
                  : showSuccessColor
                  ? "#64CD75"
                  : value
                  ? colors.text
                  : colors.iconMuted
              }
              fontFamily={fonts.medium}
              fontSize={16}
              numberOfLines={1}
              containerStyle={styles.shrink}
              // cap-trimmed to the Figma 11pt text box
              marginTop={(11 - 16 * 1.4) / 2}
              marginBottom={(11 - 16 * 1.4) / 2}
            />

            {isColor && (
              <View
                style={{
                  padding: 6,
                  backgroundColor: colorBg,
                  marginLeft: 4,
                }}
              />
            )}
          </View>
        </View>
        {!showIcon ? (
          <Icons
            family="MaterialSymbolsRounded"
            name="expand_more"
            size={24}
            color={colors.iconMuted}
          />
        ) : null}
      </TouchableOpacity>

      {/* Modal for options — the shared FloatingSheet glass card (app
          modal rule: blurred dim backdrop + blurred glass outline, like the
          post-options sheet), replacing the old un-blurred card */}
      <FloatingSheet
        visible={isModalVisible}
        onDismiss={closeModal}
        title={modalTitle}
      >
        <View>
          {/* Figma Search-bar: 40 pill, white 4% + GLASS */}
          {isSearch && (
            <SearchInput
              placeholder="Search..."
              value={searchText}
              onChangeText={setSearchText}
              marginBottom={8}
            />
          )}

          {displayData && displayData.length > 0 ? (
            <FlatList
              data={displayData}
              keyExtractor={(item, index) =>
                item && item._id ? item._id.toString() : index.toString()
              }
              renderItem={renderItem}
              onEndReached={loadMoreData}
              onEndReachedThreshold={0.5}
              style={{ maxHeight: 400 }}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <EmptyState
              compact
              icon={errorMess ? "error" : "search_off"}
              title={errorMess ? "Something Went Wrong" : "No Results"}
              subtitle={errorMess || "Nothing matches this search."}
            />
          )}
        </View>
      </FloatingSheet>

      {cardInfo && (
        <ErrorComponent
          errorTitle={cardInfo}
          // the group's spacing continues under the info line
          marginBottom={marginBottom ?? 8}
        />
      )}
      {error && (
        <ErrorComponent
          errorTitle={error}
          color={errorColor || "#EE1045CC"}
          marginTop={-4}
          marginBottom={8}
        />
      )}
    </View>
  );
};

export default CustomDropdown;

const styles = StyleSheet.create({
  field: {
    width: "100%",
    minHeight: 56,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fieldColumn: {
    flex: 1,
    gap: 10,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  shrink: { flexShrink: 1 },
  container: {
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    width: "100%",
    height: 48,
  },
  labelAndValueContainer: {
    flex: 1,
    justifyContent: "center",
  },
  floatingLabel: {
    marginBottom: 2,
    textTransform: "uppercase",
  },
  valueWithLabel: {
    marginTop: -2,
  },
  modalContainer: {
    backgroundColor: COLORS.black,
    padding: 12,
    borderRadius: 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 10,
  },
  crossContainer: {
    borderRadius: 100,
    backgroundColor: "rgba(18, 18, 18, 0.04)",
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  cross: {
    width: 16,
    height: 16,
    tintColor: COLORS.white,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginVertical: 2,
  },
  selectedItem: {
    backgroundColor: "#1b1b1b",
  },
  searchInput: {
    height: 45,
    paddingHorizontal: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.inputLabel,
    fontFamily: fonts.regular,
    fontSize: 14,
    backgroundColor: COLORS.black,
    marginBottom: 10,
  },
  noDataContainer: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
