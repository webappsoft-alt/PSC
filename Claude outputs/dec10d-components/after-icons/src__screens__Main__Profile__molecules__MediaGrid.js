import { useEffect, useState } from "react";
import {
  Dimensions,
  FlatList,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import fonts from "../../../../assets/fonts";
import { Images } from "../../../../assets/images";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";
import TabEmptyState from "./TabEmptyState";
import { SortLabel } from "./ProfileCompactHeader";
import { Bone, SkeletonGroup } from "../../../../components/Skeleton";

const { width } = Dimensions.get("window");
const IMAGE_SIZE = width / 3;

const MediaGrid = ({
  mediaData = [],
  onDeletePress,
  onImagePress,
  marginBottom,
  onEditModeChange,
  onSelectionChange,
  editable = true, // owner tools (edit / lock) only on your own media
}) => {
  const { colors } = useTheme();
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);

  const toggleEditMode = () => {
    setIsEditMode(!isEditMode);
    if (isEditMode) {
      setSelectedItems([]);
    }
  };

  const toggleSelection = (itemId) => {
    setSelectedItems((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId],
    );
  };

  const handleDeletePress = () => {
    const selectedPosts = mediaData.filter((item) =>
      selectedItems.includes(item.id),
    );
    onDeletePress?.(selectedPosts);
  };

  // Notify parent of edit mode and selection changes
  useEffect(() => {
    onEditModeChange?.(isEditMode);
  }, [isEditMode]);

  useEffect(() => {
    onSelectionChange?.(selectedItems, handleDeletePress);
  }, [selectedItems]);

  const renderItem = ({ item, index }) => {
    const isSelected = selectedItems.includes(item.id);
    const imageUri = item.uri;

    return (
      <TouchableOpacity
        style={styles.imageContainer}
        onPress={() =>
          isEditMode ? toggleSelection(item.id) : onImagePress?.(item)
        }
        activeOpacity={0.8}
      >
        <ImageFast
          source={{ uri: imageUri }}
          style={styles.image}
          resizeMode="cover"
        />

        {/* Overlay icons (pin, eye, etc.) */}
        {item.isPinned && (
          <View style={styles.iconBadge}>
            <Image source={Images.pin} style={styles.smallIcon} />
          </View>
        )}

        {item.isFeatured && (
          <View style={[styles.iconBadge, { left: 36 }]}>
            <Image source={Images.star} style={styles.smallIcon} />
          </View>
        )}

        {/* Bottom info overlay */}
        {item.likesCount !== undefined && (
          <View style={styles.bottomOverlay}>
            <View style={styles.statRow}>
              <Image source={Images.heart} style={styles.statIcon} />
              <CustomText
                label={item.likesCount || 0}
                fontSize={12}
                color={COLORS.white}
              />
            </View>
            <View style={styles.statRow}>
              <Image source={Images.chat} style={styles.statIcon} />
              <CustomText
                label={item.commentsCount || 0}
                fontSize={12}
                color={COLORS.white}
              />
            </View>
          </View>
        )}

        {item.createdAt && (
          <View style={styles.dateOverlay}>
            <CustomText
              label={item.dateLabel || "10 Sept, 2025"}
              fontSize={10}
              color={COLORS.white}
            />
          </View>
        )}

        {item.isNew && (
          <View style={styles.newBadge}>
            <CustomText label="NEW" fontSize={10} fontFamily={fonts.bold} />
          </View>
        )}

        {isEditMode && (
          <View style={styles.radioContainer}>
            <View style={[!isSelected && styles.radioOuter]}>
              {isSelected && (
                <Icons
                  name="check_circle"
                  family="MaterialSymbolsRoundedFilled"
                  size={26}
                  color={COLORS.white}
                />
              )}
            </View>
          </View>
        )}

        {/* Hidden overlay */}
        {item.isHidden && (
          <View style={styles.hiddenOverlay}>
            <Image source={Images.hideBg} style={styles.hiddenIcon} />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { marginBottom }]}>
      {/* Header — only over a grid: an empty tab shows just the empty
          state, at the same top as the other tabs (client, Dec 2) */}
      {/* Figma Profile media header (Frame 7, 3751:3857): 44 tall, pad 0/12,
          sort label · edit 24 (white 48%, white while editing) · 16 ·
          window 24 · 16 · lock 20 — Material Symbols Rounded Filled */}
      {mediaData?.length > 0 && (
      <View style={styles.header}>
        <SortLabel />
        <View style={styles.headerRight}>
          {editable && (
            <TouchableOpacity onPress={toggleEditMode} hitSlop={8} accessibilityLabel="Edit media">
              <Icons
                family="MaterialSymbolsRoundedFilled"
                name="edit"
                size={24}
                color={isEditMode ? "#FFFFFF" : "rgba(255, 255, 255, 0.48)"}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity hitSlop={8} accessibilityLabel="Grid view">
            <Icons family="MaterialSymbolsRoundedFilled" name="window" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {editable && (
            <TouchableOpacity hitSlop={8} accessibilityLabel="Private media">
              <Icons family="MaterialSymbolsRoundedFilled" name="lock" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
      )}

      <FlatList
        data={mediaData}
        renderItem={renderItem}
        keyExtractor={(item, index) => String(item.id ?? item._id ?? index)}
        numColumns={3}
        scrollEnabled={false}
        contentContainerStyle={styles.gridContainer}
        // same empty state (and top) as every other profile tab
        ListEmptyComponent={<TabEmptyState tabKey="Media" />}
      />
    </View>
  );
};

export default MediaGrid;

/**
 * Loading state of the Media tab: the same 3-column square grid, pulsing
 * like every PSC skeleton — never "No Media" before the answer (client,
 * Dec 2). The 44pt bone row stands in for the grid header.
 */
export const MediaGridSkeleton = () => (
  <SkeletonGroup>
    <View style={styles.header}>
      <Bone width={120} height={20} radius={6} />
      <Bone width={72} height={20} radius={6} />
    </View>
    <View style={styles.skeletonGrid}>
      {Array.from({ length: 12 }).map((_, i) => (
        <Bone key={i} width={IMAGE_SIZE} height={IMAGE_SIZE} radius={0} style={styles.skeletonCell} />
      ))}
    </View>
  </SkeletonGroup>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap" },
  // hairline between cells so the squares read as a grid while pulsing
  skeletonCell: { borderWidth: 0.5, borderColor: "#121212" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    height: 44,
    paddingHorizontal: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  headerIcon: {
    width: 24,
    height: 24,
    tintColor: COLORS.white,
  },
  gridContainer: {
    paddingBottom: 20,
  },
  imageContainer: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  iconBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 12,
    padding: 4,
  },
  smallIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.white,
  },
  bottomOverlay: {
    position: "absolute",
    bottom: 24,
    left: 8,
    flexDirection: "row",
    gap: 8,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  statIcon: {
    width: 12,
    height: 12,
    tintColor: COLORS.white,
  },
  dateOverlay: {
    position: "absolute",
    bottom: 8,
    left: 8,
  },
  newBadge: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: COLORS.white,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  radioContainer: {
    position: "absolute",
    top: 8,
    right: 8,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.white,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  radioOuterSelected: {
    // borderColor: COLORS.buttonColor,
    // backgroundColor: COLORS.white,
  },
  hiddenOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  hiddenIcon: {
    width: 40,
    height: 40,
    tintColor: COLORS.gray2,
  },
  deleteButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gray64,
    height: 52,
    width: 52,
    borderRadius: 99,
    position: "absolute",
    bottom: 8,
    right: "50%",
    left: "50%",
    transform: [{ translateX: -26 }, { translateY: -26 }],
  },
  deleteInner: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.white,
    height: 40,
    width: 40,
    borderRadius: 99,
  },
  deleteIcon: {
    width: 20,
    height: 20,
  },
  emptyContainer: {
    marginTop: 60,
    justifyContent: "center",
    alignItems: "center",
  },
});
