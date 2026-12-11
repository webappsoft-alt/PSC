import QuotedPostCard from "../../../components/QuotedPostCard";
import PscSpinner from "../../../components/PscSpinner";
import { PSC_TOPIC_OPTIONS } from "../../../utils/feedTopics";
import { normalizeTag } from "../../../utils/feedTags";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setIsTabBarVisible } from "../../../store/reducer/playerSlice";
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Video from "react-native-video";
import fonts from "../../../assets/fonts";
import { Images } from "../../../assets/images";
import Blur from "../../../components/Blur";
import FilterModal from "../../../components/CarFilterModal";
import CustomButton from "../../../components/CustomButton";
import ScreenFooter from "../../../components/ScreenFooter";
import CustomDatePicker from "../../../components/CustomDatePicker";
import CustomDropdown from "../../../components/CustomDropdown";
import CustomInput from "../../../components/CustomInput";
import CustomInputTextOnly from "../../../components/CustomInputTextOnly";
import CustomModalGooglePlaces from "../../../components/CustomModalGooglePlaces";
import CustomSwitch from "../../../components/CustomSwitch";
import CustomText from "../../../components/CustomText";
import Divider from "../../../components/Divider";
import ErrorComponent from "../../../components/ErrorComponent";
import Header from "../../../components/Header";
import GlassBackButton from "../../../components/GlassBackButton";
import Icons from "../../../components/Icons";
import AnimatedDashedBorder from "../../../components/Auth/AnimatedDashedBorder";
import Svg, { Path } from "react-native-svg";
import ImageFast from "../../../components/ImageFast";
import ProgressiveBlur from "../../../components/ProgressiveBlur";
import ScreenWrapper, {
  ScreenHeaderSpacer,
  ScreenScrollView,
  ScreenFooterSpacer,
} from "../../../components/ScreenWrapper";
import UploadImageCustom from "../../../components/UploadImageCustom";
import { useUpload } from "../../../contexts/UploadContext";
import { post, put } from "../../../services/ApiRequest";
import { publishAudioPost } from "../../../services/radioApi";
import { COLORS } from "../../../utils/COLORS";
import { useTheme } from "../../../contexts/ThemeContext";
import { uploadAndGetUrl, uploadFileGetUrl } from "../../../utils/constants";
import { ToastMessage } from "../../../utils/ToastMessage";
import { HELD_MESSAGE, blockedMessage, isHeld } from "../../../utils/moderation";
import MentionCard from "../../../components/MentionCard";
import { backspaceMention, insertMentionTag, mentionName, readMentionQuery } from "../../../utils/mentions";
import PeopleSelection from "./molecules/PeopleSelection";
import useDictation from "../../../hooks/useDictation";
import PollOptionsEditor, {
  POLL_MIN_OPTIONS,
  POLL_MAX_OPTIONS,
  newPollOption,
} from "./molecules/PollOptionsEditor";

// Figma footer: "Today 2:00 PM" · "Wed, 14 June 2026"
// Poll opening instant from the form's STARTING DATE + HOUR; null when no
// start date is set (= publish now)
// Figma Publish-A-Post: "0/550 characters."
const POST_TEXT_MAX = 550;
// Figma: the WHAT'S HAPPENING box is 351 tall; with more text it grows
// (Publish-A-Post-Multi-line-input: the box fills the screen — 600 of 812,
// i.e. the window minus 212 for the header, counter, thread button and
// home bar). Around the text: label 8 + 16.8, footer 36, bottom 6, plus the
// iOS field's own line of room below the caret ≈ 106 (measured).
const POST_BOX_MIN = 351;
const POST_BOX_CHROME = 106;
// a box in a thread (Figma 3339:1921): 319 tall
const POST_THREAD_BOX = 319;

const pollStartsAt = (startDate, startTime) => {
  if (!startDate) return null;
  const d = new Date(startDate);
  if (Number.isNaN(d.getTime())) return null;
  if (startTime) {
    const t = new Date(startTime);
    d.setHours(t.getHours(), t.getMinutes(), 0, 0);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
};

// A start within a minute of now publishes right away (the API treats a
// publishAt within 30 s of now as "now"; later → status "scheduled")
const POLL_SCHEDULE_GRACE_MS = 60 * 1000;
const isPollScheduled = (startsAt) =>
  !!startsAt && startsAt.getTime() > Date.now() + POLL_SCHEDULE_GRACE_MS;

// Client (Nov 2026): a new poll starts today at the current hour and ends
// 72 hours later (the user can change both)
const POLL_DEFAULT_DURATION_MS = 72 * 60 * 60 * 1000;
const pollDefaultDates = () => {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + POLL_DEFAULT_DURATION_MS);
  return { start, end };
};

// Poll closing instant from the form's ENDING DATE + HOUR (device local time,
// "Date & time according to your location"); null when no end date is set.
const pollEndsAt = (endDate, endTime) => {
  if (!endDate) return null;
  const d = new Date(endDate);
  if (Number.isNaN(d.getTime())) return null;
  if (endTime) {
    const t = new Date(endTime);
    d.setHours(t.getHours(), t.getMinutes(), 0, 0);
  } else {
    d.setHours(23, 59, 0, 0);
  }
  return d;
};

// Caption rule, shared by submit and the live re-check: an Audio Post's
// recording / a poll's options are the content; a normal post needs a
// caption or at least one picture; never more than POST_TEXT_MAX.
const descriptionError = (values, { isAudioPost = false, isPoll = false } = {}) => {
  const text = values.description || "";
  if (text.length > POST_TEXT_MAX) {
    return `Description cannot exceed ${POST_TEXT_MAX} characters`;
  }
  const hasMedia = Array.isArray(values.images) && values.images.length > 0;
  if (!isAudioPost && !isPoll && !hasMedia && text.trim() === "") {
    return "Add a caption or at least one picture";
  }
  return null;
};

// Validation function
const validateForm = (
  values,
  { isAudioPost = false, isPoll = false } = {},
) => {
  const errors = {};

  // Poll: 2–20 different, non-empty options and a future closing time
  if (isPoll) {
    const texts = (values.pollOptions || [])
      .map((o) => o.text.trim())
      .filter(Boolean);
    const unique = new Set(texts.map((t) => t.toLowerCase()));
    if (texts.length < POLL_MIN_OPTIONS) {
      errors.pollOptions = `Add at least ${POLL_MIN_OPTIONS} options.`;
    } else if (unique.size !== texts.length) {
      errors.pollOptions = "Each option must be different.";
    } else if (texts.length > POLL_MAX_OPTIONS) {
      errors.pollOptions = `Up to ${POLL_MAX_OPTIONS} options.`;
    }
    const endsAt = pollEndsAt(values.endDate, values.endTime);
    const startsAt = pollStartsAt(values.startDate, values.startTime);
    const scheduled = isPollScheduled(startsAt);
    const opensAt = scheduled ? startsAt.getTime() : Date.now();
    if (endsAt && endsAt.getTime() <= opensAt) {
      errors.endDate = scheduled
        ? "The poll must end after its starting date."
        : "The poll's ending date must be in the future.";
    }
  }

  // Description (an Audio Post's recording is the content — text optional;
  // client, Nov 2026: a caption isn't necessary either, someone can post
  // just an image — text is required only when there is no media)
  const descError = descriptionError(values, { isAudioPost, isPoll });
  if (descError) errors.description = descError;

  // Size
  if (!values.size) {
    errors.size = "Image size is required";
  }

  // Images: optional — a post is a caption, pictures, or both (client:
  // "someone can post just an image"; text posts exist too). The "nothing
  // at all" case is reported once, on the caption box.

  // Topic (not part of a poll)
  if (!isPoll && !values.topic) {
    errors.topic = "Topic is required";
  }

  // Age Rating (not part of a poll)
  if (!isPoll && !values.ageRating) {
    errors.ageRating = "Age rating is required";
  }

  // Content Rating
  if (!values.contentRating) {
    errors.contentRating = "Content visibility is required";
  }

  // Location (optional for an Audio Post, not part of a poll)
  if ((isAudioPost || isPoll) && !values.location) {
    // nothing to check
  } else if (!values.location) {
    errors.location = "Location is required";
  } else if (
    !values.location.address ||
    !values.location.latitude ||
    !values.location.longitude
  ) {
    errors.location = "Complete location details are required";
  }

  // Available To
  if (!values.availableTo || values.availableTo.length === 0) {
    errors.availableTo = "At least one availability option is required";
  }

  // TOS Confirmation
  if (!values.tosConfirmation) {
    errors.tosConfirmation = "You must confirm the post is within TOS";
  }

  return errors;
};

const topics = PSC_TOPIC_OPTIONS;

const LAST_AGE_RATING_KEY = "psc:lastAgeRating";
const LAST_LOCATION_KEY = "psc:lastPostLocation";
const ageLimt = [
  { name: "+14", subtitle: "14 years old or older" },
  { name: "+16", subtitle: "16 years old or older" },
  { name: "+18", subtitle: "18 years old or older" },
  { name: "+21", subtitle: "21 years old or older" },
];

const Rating = [
  { name: "Public" },
  { name: "Followers" },
  { name: "BFFs" },
  { name: "Private" },
];

// Permission fields array for rendering
// Figma Publish-A-Post (2257:2684) labels
const permissionFields = [
  { key: "canUpvote", label: "CAN UPVOTE?" },
  { key: "canComment", label: "CAN COMMENT?" },
  { key: "canRepost", label: "CAN REPOST?" },
  { key: "canShare", label: "CAN SHARE?" },
  { key: "canSave", label: "CAN SAVE?" },
];

// Publish-A-Poll (Figma) toggle labels
const pollPermissionFields = [
  { key: "canUpvote", label: "CAN UPVOTE?" },
  { key: "canComment", label: "CAN COMMENT?" },
  { key: "canRepost", label: "CAN REPOST?" },
  { key: "canShare", label: "CAN SHARE?" },
  { key: "canSave", label: "CAN SAVE?" },
];

// Figma "Bar-de-recherche" toggle row (7572:11721): 56 tall, radius 12,
// white 4%, 12 padding · label Medium 12 @64% uppercase → 10 → Yes/No
// Medium 16; the text column is top-aligned (label cap 12 below the top).
// RN 1.4 line boxes: 0.353 em above a cap, 0.35 em below the baseline.
const FIELD_TEXT_TOP = 12 - 0.353 * 12;
const FIELD_VALUE_GAP = 10 - 0.35 * 12 - 0.353 * 16;
const FieldToggleRow = ({ label, value, setValue }) => {
  const { colors } = useTheme();
  return (
    <View
      style={{
        height: 56,
        borderRadius: 12,
        paddingHorizontal: 12,
        backgroundColor: colors.surfaceAlt,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
      }}
    >
      <View
        style={{ flex: 1, alignSelf: "flex-start", marginTop: FIELD_TEXT_TOP }}
      >
        <CustomText
          label={label}
          fontSize={12}
          fontFamily={fonts.medium}
          color={colors.textSecondary}
          numberOfLines={1}
        />
        <CustomText
          label={value ? "Yes" : "No"}
          fontSize={16}
          fontFamily={fonts.medium}
          color={colors.text}
          marginTop={FIELD_VALUE_GAP}
        />
      </View>
      <CustomSwitch value={value} setValue={setValue} />
    </View>
  );
};

// Available To options for FilterModal
const availableToOptions = [
  { name: "Public" },
  { name: "Private" },
  { name: "Premium" },
  { name: "PremiumPlus" },
];

const CreatePost = ({ route }) => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const { colors, isDark } = useTheme();

  useEffect(() => {
    if (isFocused) {
      dispatch(setIsTabBarVisible(true));
    }
  }, [isFocused, dispatch]);

  const detectMediaType = (url) => {
    if (
      typeof url === "string" &&
      url.match(/\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v)(\?.*)?$/i)
    ) {
      return "video";
    }
    return "image";
  };
  const { startUpload, completeUpload, failUpload } = useUpload();
  // Check if we're in edit mode
  const editMode = route?.params?.editMode || false;
  const existingPost = route?.params?.postData || null;
  const parentPostId = route?.params?.parentPostId || null;
  // Repost › Respond (client, Dec 7): a new post of your own that @mentions
  // the author and carries the original as a quote under the caption
  const respondTo = route?.params?.respondTo || null;
  // Audio Post recorder → "Continue": the edited draft (a Radio, kind "audio")
  const audioPost = route?.params?.audioPost || null;
  const isAudioPost = !!audioPost?._id;
  // + menu → Poll (Figma Publish-A-Poll): the post form plus the options list
  const isPoll =
    route?.params?.postType === "poll" && !editMode && !isAudioPost;

  // Helper function to transform API data for edit mode
  const transformPostDataForEdit = (postData) => {
    if (!postData) return null;

    const transformed = { ...postData };

    // Transform age rating from number to "+XX" format
    if (typeof postData.ageRating === "number") {
      transformed.ageRating = `+${postData.ageRating}`;
    }

    // Transform availableTo from API format to display format
    if (
      Array.isArray(postData.availableTo) &&
      postData.availableTo.length > 0
    ) {
      transformed.availableTo = postData.availableTo.map((value) => {
        // Convert "premiumPlus" to "PremiumPlus", others capitalize first letter
        if (value === "premiumPlus") return "PremiumPlus";
        return value.charAt(0).toUpperCase() + value.slice(1);
      });
    }

    // Transform startDate from object to Date
    if (postData.startDate && typeof postData.startDate === "object") {
      const { date, time } = postData.startDate;
      transformed.startDate =
        date && date.trim() !== "" ? new Date(`${date}T00:00:00`) : null;
      transformed.startTime =
        time && time.trim() !== "" ? new Date(`2000-01-01T${time}:00`) : null;
    }

    // Transform endDate from object to Date
    if (postData.endDate && typeof postData.endDate === "object") {
      const { date, time } = postData.endDate;
      transformed.endDate =
        date && date.trim() !== "" ? new Date(`${date}T00:00:00`) : null;
      transformed.endTime =
        time && time.trim() !== "" ? new Date(`2000-01-01T${time}:00`) : null;
    }

    // Transform privacy back to permissions
    if (postData.privacy) {
      transformed.permissions = {
        canUpvote: postData.privacy.upvote ?? false,
        canComment: postData.privacy.comment ?? false,
        canRepost: postData.privacy.repost ?? false,
        canShare: postData.privacy.share ?? false,
        canSave: postData.privacy.save ?? false,
      };
      transformed.tosConfirmation = postData.privacy.TOS ?? false;
    }

    // Map mentions to collaborators and sponsors
    transformed.collaborators =
      postData.mentionBy || postData.mentions || postData.collaborators || [];
    transformed.sponsors = postData.sponsors || postData.sponsoredBy || [];

    // Handle topic object mapping
    if (typeof postData.topic === "string") {
      const foundTopic = topics.find((t) => t.name === postData.topic);
      if (foundTopic) {
        transformed.topic = foundTopic;
      }
    }

    // Transform location if coordinates is an array
    if (postData.location && Array.isArray(postData.location.coordinates)) {
      transformed.location = {
        address: postData.location.address,
        latitude: postData.location.coordinates[1],
        longitude: postData.location.coordinates[0],
        city: postData.location.city || "",
        country: postData.location.country || "",
      };
    }

    // Transform description if it's an array
    if (Array.isArray(postData.description)) {
      transformed.description = postData.description[0] || "";
      if (postData.description.length > 1) {
        transformed.threads = postData.description.slice(1).map((desc) => ({
          description: desc,
          id: Math.random().toString(36).substr(2, 9),
        }));
      }
    }

    return transformed;
  };

  const transformedPost =
    editMode || (parentPostId && !respondTo)
      ? transformPostDataForEdit(existingPost)
      : existingPost;

  const [HandleImageSelect, setHandleImageSelect] = useState(null);
  const [isAddStepModal, setIsAddStepModal] = useState(false);
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [isAgeLimitModalVisible, setIsAgeLimitModalVisible] = useState(false);
  const [isContentRatingModalVisible, setIsContentRatingModalVisible] =
    useState(false);
  const [isAvailableToModalVisible, setIsAvailableToModalVisible] =
    useState(false);
  const [currentHashtag, setCurrentHashtag] = useState("");

  const [uploadedImages, setUploadedImages] = useState(
    transformedPost?.images || [],
  );
  const [uploadedMediaTypes, setUploadedMediaTypes] = useState(
    transformedPost?.images?.map(detectMediaType) || [],
  );
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageModal, setImageModal] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const camera = useRef(null);

  // Form state
  // "@" mentions typed in WHAT'S HAPPENING: [{ user, name }] — and the
  // person from the profile "Mention" button
  const profileMention = route?.params?.mentionUser?._id ? route.params.mentionUser : null;
  const [textMentions, setTextMentions] = useState(() =>
    profileMention ? [{ user: profileMention._id, name: mentionName(profileMention) }] : [],
  );
  // Figma 8804:3551: a mention shows inline — picture 14 r4 · 4 · blue name
  // (was a chip above the text): name → picture for the field
  const [mentionPics, setMentionPics] = useState(() =>
    profileMention
      ? {
          [mentionName(profileMention)]: {
            uri: profileMention?.profile?.avatar,
            color: profileMention?.profile?.profileColor,
          },
        }
      : {},
  );
  const [mentionClosed, setMentionClosed] = useState(false);
  // poll option typing "@…": { query, onSelect, onClose } from the editor
  const [pollMention, setPollMention] = useState(null);
  // WHAT'S HAPPENING box: text height (grows the box) and the Figma
  // open_in_full → full height
  const [descContentH, setDescContentH] = useState(0);
  const [descExpanded, setDescExpanded] = useState(false);
  const [threadsH, setThreadsH] = useState(0);
  const [dividerYs, setDividerYs] = useState({});
  const [description, setDescription] = useState(
    transformedPost?.description ||
      (route?.params?.mentionUser?._id ? `@${mentionName(route.params.mentionUser)} ` : ""),
  );
  const [threads, setThreads] = useState(transformedPost?.threads || []);
  const [size, setSize] = useState(transformedPost?.size || "1:1 ratio");
  const [images, setImages] = useState(uploadedImages);
  const [topic, setTopic] = useState(transformedPost?.topic || null);
  // Client (Nov 2026): age rating auto-filled — the minimum by default,
  // then whatever was used last (remembered on publish)
  const [ageRating, setAgeRating] = useState(
    transformedPost?.ageRating || ageLimt[0].name,
  );
  useEffect(() => {
    if (transformedPost?.ageRating) return undefined;
    let alive = true;
    AsyncStorage.getItem(LAST_AGE_RATING_KEY)
      .then((v) => {
        if (alive && v && ageLimt.some((a) => a.name === v)) setAgeRating(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [hashtags, setHashtags] = useState(transformedPost?.hashtags || []);
  const [contentRating, setContentRating] = useState(
    transformedPost?.contentRating || "Public",
  );
  // Client (Nov 2026): location auto-filled from the user's current
  // location (the feed header one) — they can still change it
  const currentLocation = useSelector((state) => state.users.location);
  const [location, setLocation] = useState(() => {
    if (transformedPost?.location) return transformedPost.location;
    const cur = currentLocation;
    if (cur?.latitude && cur?.longitude) {
      return {
        address:
          cur.address ||
          [cur.city, cur.country].filter(Boolean).join(", ") ||
          `${cur.latitude}, ${cur.longitude}`,
        latitude: cur.latitude,
        longitude: cur.longitude,
        city: cur.city || "",
        country: cur.country || "",
      };
    }
    return null;
  });
  // The feed location often arrives after this screen opens (it was left
  // empty then): fill it in when it comes; with no current location, the
  // place used on the last post. Never overrides a place the user picked.
  const locationTouched = useRef(!!transformedPost?.location);
  useEffect(() => {
    if (locationTouched.current || location?.latitude) return;
    const cur = currentLocation;
    if (cur?.latitude && cur?.longitude) {
      setLocation({
        address:
          cur.address ||
          [cur.city, cur.country].filter(Boolean).join(", ") ||
          `${cur.latitude}, ${cur.longitude}`,
        latitude: cur.latitude,
        longitude: cur.longitude,
        city: cur.city || "",
        country: cur.country || "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLocation?.latitude, currentLocation?.longitude]);
  useEffect(() => {
    if (locationTouched.current) return undefined;
    let alive = true;
    AsyncStorage.getItem(LAST_LOCATION_KEY)
      .then((v) => {
        if (!alive || !v) return;
        const last = JSON.parse(v);
        if (!last?.latitude) return;
        setLocation((cur) => (cur?.latitude || locationTouched.current ? cur : last));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [collaborators, setCollaborators] = useState(
    // Profile "Mention" button pre-tags that user
    transformedPost?.collaborators ||
      (route?.params?.mentionUser?._id ? [route.params.mentionUser] : []),
  );
  // Profile "Mention": the person shows inside the WHAT'S HAPPENING box as
  // a chip with their picture and name (client, Nov 2026)
  // …and every person picked from an "@" in the text (client, Nov 2026:
  // "@" is only the command to call the user, not the final render)
  // (chips replaced by the inline Figma mention — kept empty)
  const [mentionChipUsers, setMentionChipUsers] = useState([]);
  const addMentionChip = useCallback((u) => {
    if (!u?._id) return;
    setMentionChipUsers((prev) =>
      prev.some((x) => String(x?._id) === String(u._id)) ? prev : [...prev, u],
    );
    setCollaborators((prev) =>
      prev.some((x) => String(x?._id || x) === String(u._id)) ? prev : [...prev, u],
    );
  }, []);
  const removeMentionChip = useCallback((u) => {
    setMentionChipUsers((prev) =>
      prev.filter((x) => String(x?._id) !== String(u?._id)),
    );
    setCollaborators((prev) =>
      prev.filter((x) => String(x?._id || x) !== String(u?._id)),
    );
  }, []);
  const [sponsors, setSponsors] = useState(transformedPost?.sponsors || []);
  // a new poll opens with its default starting / ending date + hour
  const [pollDefaults] = useState(() => (isPoll ? pollDefaultDates() : null));
  const [startDate, setStartDate] = useState(
    transformedPost?.startDate || pollDefaults?.start || null,
  );
  const [startTime, setStartTime] = useState(
    transformedPost?.startTime || pollDefaults?.start || null,
  );
  const [endDate, setEndDate] = useState(
    transformedPost?.endDate || pollDefaults?.end || null,
  );
  const [endTime, setEndTime] = useState(
    transformedPost?.endTime || pollDefaults?.end || null,
  );
  const [availableTo, setAvailableTo] = useState(
    transformedPost?.availableTo || ["Public"],
  );
  const [permissions, setPermissions] = useState(
    transformedPost?.permissions || {
      canUpvote: true,
      canComment: true,
      canRepost: true,
      canShare: true,
      canSave: true,
    },
  );
  const [tosConfirmation, setTosConfirmation] = useState(
    transformedPost?.tosConfirmation ?? true,
  );
  const [makeItContinuous, setMakeItContinuous] = useState(
    transformedPost?.makeItContinuous ?? true,
  );

  const [mutedVideos, setMutedVideos] = useState({});
  // WHAT'S HAPPENING mic: speak → live text (Audio Post recognition)
  const descriptionRef = useRef(description);
  descriptionRef.current = description;
  const dictation = useDictation({
    getBaseText: () => descriptionRef.current,
    onText: setDescription,
  });
  useEffect(() => {
    if (!isFocused && dictation.listening) dictation.stop();
  }, [isFocused, dictation]);
  const [pollOptions, setPollOptions] = useState(() => [
    newPollOption(),
    newPollOption(),
  ]);
  const [containsAI, setContainsAI] = useState(false);


  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // People Selection State
  const [selectionVisible, setSelectionVisible] = useState(false);
  const [selectionType, setSelectionType] = useState("collaborators");

  // Handle form submission
  const handleSubmit = async () => {
    if (dictation.listening) dictation.stop();
    try {
      // Validate form
      const formValues = {
        description,
        size,
        images: uploadedImages,
        topic,
        ageRating,
        hashtags,
        contentRating,
        location,
        availableTo,
        permissions,
        tosConfirmation,
        pollOptions,
        startDate,
        startTime,
        endDate,
        endTime,
      };

      const validationErrors = validateForm(formValues, {
        isAudioPost,
        isPoll,
      });

      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        console.log("Form Errors:", validationErrors);
        ToastMessage(
          (isPoll &&
            (validationErrors.pollOptions || validationErrors.endDate)) ||
            "Please fill all required fields",
          "error",
        );
        return;
      }

      setErrors({});

      // If in edit mode, we still wait for navigation because it's an update
      if (editMode) {
        setIsSubmitting(true);
      } else {
        // Create mode - instant navigation
        startUpload(
          "post",
          isAudioPost
            ? "Publishing your audio post..."
            : isPoll
            ? "Publishing your poll..."
            : "Uploading your post...",
        );
        navigation.reset({
          index: 0,
          routes: [{ name: "TabStack" }],
        });
      }

      // Helper function to handle the actual submission logic
      const submitPost = async () => {
        try {
          setIsSubmitting(true);

          // Helper function to format date
          const formatDate = (date) => {
            if (!date) return null;
            const d = new Date(date);
            return d.toISOString().split("T")[0]; // Returns YYYY-MM-DD
          };

          // Helper function to format time
          const formatTime = (time) => {
            if (!time) return null;
            const t = new Date(time);
            return `${String(t.getHours()).padStart(2, "0")}:${String(
              t.getMinutes(),
            ).padStart(2, "0")}`; // Returns HH:MM
          };

          // Extract age rating number
          const ageRatingNumber = parseInt(ageRating?.replace("+", ""));

          // Transform availableTo to lowercase/camelCase array
          const availableToArray = availableTo.map((item) => {
            // Convert "PremiumPlus" to "premiumPlus", others to lowercase
            if (item === "PremiumPlus") return "premiumPlus";
            return item.toLowerCase();
          });

          // Prepare description array (including threads)
          const descriptionArray = [description];
          threads.forEach((thread) => {
            if (thread.description && thread.description.trim() !== "") {
              descriptionArray.push(thread.description);
            }
          });

          // Prepare API payload matching the required structure
          const payload = {
            description: descriptionArray,
            // "@Name" still in the text → tappable in the feed
            textMentions: textMentions.filter((m) =>
              descriptionArray.join("\n").includes(`@${m.name}`),
            ),
            images: uploadedImages,
            size,
            topic: topic?.name,
            ageRating: ageRatingNumber,
            mentions: collaborators.map((u) =>
              typeof u === "string" ? u : u?._id || u?.id,
            ),
            hashtags,
            location: {
              type: "Point",
              coordinates: [location?.longitude || 0, location?.latitude || 0],
              city: location?.city || "",
              country: location?.country || "",
              address: location?.address || "",
            },
            sponsoredBy: sponsors.map((u) =>
              typeof u === "string" ? u : u?._id || u?.id,
            ),
            availableTo: availableToArray,
            privacy: {
              upvote: permissions.canUpvote,
              comment: permissions.canComment,
              repost: permissions.canRepost,
              share: permissions.canShare,
              save: permissions.canSave,
              TOS: tosConfirmation,
            },
            makeItContinuous: makeItContinuous,
            ...(parentPostId && { parentPostId }),
            ...(parentPostId && respondTo && { isResponse: true }),
          };

          if (isPoll) {
            // fields a poll doesn't ask for (the API rejects an empty
            // location's "" city / country / address)
            if (!Number.isFinite(payload.ageRating)) payload.ageRating = 14;
            if (!location?.address) delete payload.location;
            payload.containsAI = containsAI;
            // STARTING DATE + HOUR in the future → scheduled; a start at
            // (or before) now publishes right away
            const startsAt = pollStartsAt(startDate, startTime);
            if (isPollScheduled(startsAt)) {
              payload.publishAt = startsAt.toISOString();
            }
            const endsAt = pollEndsAt(endDate, endTime);
            payload.poll = {
              options: pollOptions
                .filter((o) => o.text.trim())
                .map((o) => ({
                  text: o.text.trim(),
                  // "@user" tagged option → their photo in the poll
                  ...(o.mention?._id ? { mention: o.mention._id } : {}),
                })),
              endsAt: endsAt ? endsAt.toISOString() : null,
            };
          }

          // Add startDate and endDate only if they exist (optional)
          if (startDate || startTime) {
            // the API accepts "" for a missing part, not null
            payload.startDate = {
              date: formatDate(startDate) || "",
              time: formatTime(startTime) || "",
            };
          }

          if (endDate || endTime) {
            // the API accepts "" for a missing part, not null
            payload.endDate = {
              date: formatDate(endDate) || "",
              time: formatTime(endTime) || "",
            };
          }
          // console.log("formm---data", payload);

          // Make API call
          if (isAudioPost) {
            // Audio Post: publish the recorder's draft with these details
            const { size: _size, parentPostId: _parent, textMentions: _textMentions, ...audioPayload } =
              payload;
            if (!location) delete audioPayload.location;
            for (const key of ["startDate", "endDate"]) {
              if (audioPayload[key]) {
                audioPayload[key] = {
                  date: audioPayload[key].date || "",
                  time: audioPayload[key].time || "",
                };
              }
            }
            audioPayload.description = descriptionArray.filter(
              (d) => d && d.trim() !== "",
            );
            const response = await publishAudioPost(
              audioPost._id,
              audioPayload,
            );
            if (response?.data?.success) {
              completeUpload(isHeld(response) ? HELD_MESSAGE : "Audio post published");
            } else {
              failUpload(
                response?.data?.message || "Failed to publish audio post",
              );
            }
          } else if (editMode && (existingPost?._id || existingPost?.id)) {
            // Edit mode - update existing post
            const response = await put(
              `posts/${existingPost._id || existingPost.id}`,
              payload,
            );
            // console.log("Update Response:-->", response.data?.data);

            if (response?.data?.success) {
              if (ageRating) AsyncStorage.setItem(LAST_AGE_RATING_KEY, ageRating).catch(() => {});
              if (location?.latitude) AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location)).catch(() => {});
              ToastMessage("Post updated successfully", "success");
              navigation.goBack();
            } else {
              const errorMessage =
                response?.data?.message ||
                response?.message ||
                "Failed to update post";
              console.error("Update failed:", response);
              ToastMessage(errorMessage, "error");
            }
          } else {
            // Create mode - create new post
            const response = await post("posts", payload);
            console.log("Create Response:", response);

            if (response?.data?.success) {
              if (ageRating) AsyncStorage.setItem(LAST_AGE_RATING_KEY, ageRating).catch(() => {});
              if (location?.latitude) AsyncStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location)).catch(() => {});
              completeUpload(
                isHeld(response)
                  ? HELD_MESSAGE
                  : isPoll
                  ? payload.publishAt
                    ? "Poll scheduled"
                    : "Poll published"
                  : "Post created successfully",
              );
            } else {
              const errorMessage =
                response?.data?.message ||
                response?.message ||
                "Failed to create post";
              console.error("Create failed:", response);
              failUpload(errorMessage);
            }
          }
        } catch (error) {
          // a blocked post is an expected outcome, not an app error
          if (!blockedMessage(error)) console.error("Error submitting post:", error);
          if (editMode) {
            const errorMessage =
              error.response?.data?.message ||
              error.message ||
              "Failed to submit post";
            ToastMessage(errorMessage, "error");
          } else {
            failUpload(
              blockedMessage(error) || "Failed to create post. Please try again.",
            );
          }
        } finally {
          setIsSubmitting(false);
        }
      };

      // Execute submission in background
      submitPost();
    } catch (error) {
      console.error("Error in handleSubmit:", error);
      setIsSubmitting(false);
    }
  };

  const handleLocationSelect = async (locationData) => {
    locationTouched.current = true;
    // Save the selected location with all required fields
    setLocation({
      address: locationData?.address,
      latitude: locationData?.latitude,
      longitude: locationData?.longitude,
      city: locationData?.city || "",
      country: locationData?.country || "",
    });
    setIsAddStepModal(false);
  };

  const handleAddHashtag = () => {
    if (currentHashtag.trim()) {
      // Check if already have 3 tags
      if (hashtags.length >= 3) {
        ToastMessage(
          "3 tags maximum",
          "error",
        );
        return;
      }

      // tags are lowercase with no spaces (client): "Elon MuSk" → "elonmusk"
      const tag = normalizeTag(currentHashtag);
      if (!tag) {
        setCurrentHashtag("");
        return;
      }

      // Check if hashtag already exists
      if (!hashtags.includes(tag)) {
        setHashtags([...hashtags, tag]);
      }
      setCurrentHashtag("");
    }
  };

  // Comma or Enter ends a tag (several comma-separated parts → several tags,
  // max 3). Spaces can be typed and are removed when the tag is added, so
  // "Elon MuSk," → #elonmusk (client: tags are lowercase, no spaces).
  const handleHashtagInput = (text) => {
    if (!text.includes(",")) {
      setCurrentHashtag(text.replace(/#/g, ""));
      return;
    }
    const pieces = text.split(",");
    const rest = pieces.pop(); // after the last comma: still typing
    let next = [...hashtags];
    let full = false;
    pieces.forEach((piece) => {
      const tag = normalizeTag(piece);
      if (!tag || next.includes(tag)) return;
      if (next.length >= 3) {
        full = true;
        return;
      }
      next.push(tag);
    });
    if (next.length !== hashtags.length) setHashtags(next);
    if (full) ToastMessage("3 tags maximum", "error");
    setCurrentHashtag(rest.replace(/#/g, "").replace(/^\s+/, ""));
  };

  const handleRemoveHashtag = (index) => {
    const updatedHashtags = hashtags.filter((_, i) => i !== index);
    setHashtags(updatedHashtags);
  };

  // Thread handlers
  const handleAddThread = () => {
    setThreads([...threads, { id: Date.now(), description: "" }]);
  };

  const handleRemoveThread = (threadId) => {
    setThreads(threads.filter((thread) => thread.id !== threadId));
  };

  const handleThreadChange = (threadId, text) => {
    setThreads(
      threads.map((thread) =>
        thread.id === threadId ? { ...thread, description: text } : thread,
      ),
    );
  };

  // Image/Video upload handlers
  // one file → its uploaded URL (null when the upload fails)
  const uploadOne = async (file) => {
    // Detect if file is a video based on mime type or file extension
    const isVideo =
      file?.mime?.startsWith("video/") ||
      file?.type?.startsWith("video/") ||
      file?.path?.match(/\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v)$/i);
    let mediaUrl;
    if (isVideo) {
      const videoType = file?.mime || file?.type || "video/mp4";
      const videoFile = {
        localUri: file?.path,
        name: file?.filename || file?.name || `video_${Date.now()}.mp4`,
        type: videoType,
      };
      const response = await uploadFileGetUrl(videoFile, videoType);
      mediaUrl = response?.file || response?.url;
    } else {
      mediaUrl = await uploadAndGetUrl(file);
    }
    return mediaUrl ? { url: mediaUrl, type: isVideo ? "video" : "image" } : null;
  };

  // accepts one picked file or several (multi-select gallery, client Nov 2026)
  const handleImageChange = async (fileOrFiles) => {
    const files = (Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles]).filter(
      (f) => f?.path,
    );
    if (!files.length) return;
    try {
      setImgLoading(true);
      const results = [];
      for (const file of files) {
        try {
          const r = await uploadOne(file);
          if (r) results.push(r);
        } catch (e) {
          console.log("Media upload error:", e);
        }
      }
      if (results.length) {
        const newImages = [...uploadedImages, ...results.map((r) => r.url)];
        const newMediaTypes = [...uploadedMediaTypes, ...results.map((r) => r.type)];
        setUploadedImages(newImages);
        setUploadedMediaTypes(newMediaTypes);
        setImages(newImages); // Sync with form state
        setSelectedImageIndex(uploadedImages.length); // Select the first added media
        ToastMessage(
          results.length > 1
            ? `${results.length} files uploaded successfully`
            : results[0].type === "video"
            ? "Video uploaded successfully"
            : "Image uploaded successfully",
          "success",
        );
      }
      if (results.length < files.length) {
        ToastMessage(
          files.length === 1
            ? "Failed to upload media"
            : `${files.length - results.length} file(s) failed to upload`,
          "error",
        );
      }
      setImgLoading(false);
      setImageModal(false);
    } catch (error) {
      console.log("Media upload error:", error);
      setImgLoading(false);
      ToastMessage("Failed to upload media", "error");
    }
  };

  const handleCapture = async (result) => {
    if (result) {
      await handleImageChange(result);
    }
  };

  const handleDeleteImage = (index) => {
    if (index !== null && index !== undefined) {
      const updatedImages = uploadedImages?.filter((_, i) => i !== index);
      const updatedMediaTypes = uploadedMediaTypes?.filter(
        (_, i) => i !== index,
      );
      setUploadedImages(updatedImages);
      setUploadedMediaTypes(updatedMediaTypes);
      setImages(updatedImages); // Sync with form state

      // Adjust selected index if needed
      if (selectedImageIndex >= updatedImages?.length) {
        setSelectedImageIndex(Math.max(0, updatedImages.length - 1));
      }
      setImageModal(false);
    }
  };

  // Toggle mute for current video
  const toggleMute = useCallback(() => {
    setMutedVideos((prev) => ({
      ...prev,
      [selectedImageIndex]: !prev[selectedImageIndex],
    }));
  }, [selectedImageIndex]);

  // Get mute state for current video
  const isCurrentVideoMuted = () => {
    return mutedVideos[selectedImageIndex] || false;
  };

  // Calculate aspect ratio based on selected size
  const getAspectRatioStyle = () => {
    const containerWidth = 358; // Approximate width based on padding
    let height;

    switch (size) {
      case "1:1 ratio":
        height = containerWidth; // Square
        break;
      case "4:5 ratio":
        height = (containerWidth * 5) / 4; // Portrait
        break;
      case "16:9 ratio":
        height = (containerWidth * 9) / 16; // Landscape
        break;
      default:
        height = containerWidth;
    }

    return { height };
  };

  // Log validation errors for debugging
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      console.log("Form Validation Errors:", errors);
    }
  }, [errors]);

  // Real-time error clearing: when a field becomes valid, remove its error
  useEffect(() => {
    setErrors((prevErrors) => {
      const updated = { ...prevErrors };
      let changed = false;

      // the caption error follows the text live: gone as soon as the text
      // is back under the limit (also when it is emptied) or a picture /
      // caption is added — it used to stay after deleting all the text
      if (updated.description) {
        const now = descriptionError(
          { description, images: uploadedImages },
          { isAudioPost, isPoll },
        );
        if (!now) {
          delete updated.description;
          changed = true;
        } else if (now !== updated.description) {
          updated.description = now;
          changed = true;
        }
      }
      if (updated.size && size) {
        delete updated.size;
        changed = true;
      }
      if (updated.images && uploadedImages.length > 0) {
        delete updated.images;
        changed = true;
      }
      if (updated.topic && topic) {
        delete updated.topic;
        changed = true;
      }
      if (updated.ageRating && ageRating) {
        delete updated.ageRating;
        changed = true;
      }
      if (updated.contentRating && contentRating) {
        delete updated.contentRating;
        changed = true;
      }
      if (
        updated.location &&
        location?.address &&
        location?.latitude &&
        location?.longitude
      ) {
        delete updated.location;
        changed = true;
      }
      if (updated.availableTo && availableTo.length > 0) {
        delete updated.availableTo;
        changed = true;
      }
      if (updated.tosConfirmation && tosConfirmation) {
        delete updated.tosConfirmation;
        changed = true;
      }

      return changed ? updated : prevErrors;
    });
  }, [
    description,
    size,
    uploadedImages,
    topic,
    ageRating,
    contentRating,
    location,
    availableTo,
    tosConfirmation,
  ]);

  const screenWidth = Dimensions.get("window").width;
  // threads (Figma 3339:1910): rail dots measured from the content column
  const hasThreads = threads.length > 0;
  const railDots = hasThreads && threadsH
    ? [
        0,
        ...threads.map((_, i) => (dividerYs[i] != null ? dividerYs[i] - 8 + 0.5 : null)).filter((y) => y != null),
        threadsH - 16,
      ]
    : [];
  const postBoxMax = Math.max(POST_BOX_MIN, Dimensions.get("window").height - 212);
  const postBoxHeight = descExpanded
    ? postBoxMax
    : Math.min(
        postBoxMax,
        Math.max(threads.length ? POST_THREAD_BOX : POST_BOX_MIN, Math.ceil(descContentH + POST_BOX_CHROME)),
      );
  const [scrollOffset, setScrollOffset] = useState(0);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const handleScroll = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    setScrollOffset(contentOffsetX);
    const index = Math.round(contentOffsetX / (screenWidth - 32));
    setCarouselIndex(index);
    setSelectedImageIndex(index);
  };

  const getBorderRadiusStyle = (index) => {
    const cardWidth = screenWidth - 32;
    const scrollProgress = scrollOffset / cardWidth;
    const currentIndex = Math.round(scrollProgress);
    const isScrolling = Math.abs(scrollProgress - currentIndex) > 0.01;

    if (!isScrolling) {
      return {
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        borderBottomLeftRadius: 16,
        borderBottomRightRadius: 16,
      };
    }

    if (index === Math.floor(scrollProgress)) {
      return {
        borderTopLeftRadius: 16,
        borderTopRightRadius: 0,
        borderBottomLeftRadius: 16,
        borderBottomRightRadius: 0,
      };
    } else if (index === Math.ceil(scrollProgress)) {
      return {
        borderTopLeftRadius: 0,
        borderTopRightRadius: 16,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 16,
      };
    }

    return {
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
    };
  };

  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  // "@…" in WHAT'S HAPPENING or a poll option → one floating people card at
  // the bottom of the screen (FloatingSheet position, above the keyboard)
  const descQuery = mentionClosed ? null : readMentionQuery(description);
  const activeMention =
    pollMention ||
    (descQuery !== null
      ? {
          query: descQuery,
          onClose: () => setMentionClosed(true),
          onSelect: (u) => {
            if (!u?._id) return;
            // Figma 8804:3551: the "@query" becomes the person inline —
            // picture + name in mention blue (the text keeps "@Name", which
            // the feed renders as the tappable name); still a tagged person
            const name = mentionName(u);
            setDescription((d) => insertMentionTag(d, u));
            setMentionClosed(false);
            setTextMentions((prev) =>
              prev.some((m) => String(m.user) === String(u._id)) ? prev : [...prev, { user: u._id, name }],
            );
            setMentionPics((prev) => ({
              ...prev,
              [name]: { uri: u?.profile?.avatar, color: u?.profile?.profileColor },
            }));
            setCollaborators((prev) =>
              prev.some((x) => String(x?._id || x) === String(u._id)) ? prev : [...prev, u],
            );
          },
        }
      : null);

  return (
    <View style={{ flex: 1 }}>
    <ScreenWrapper
      headerBlur
      footerBlur
      headerUnScrollable={() => (
        <Header
          title={
            editMode ? "Edit Post" : audioPost ? "Create Audio Post" : "Publish A Post"
          }
          rightIcon={
            // Figma Publish-A-Post: 40 glass (white 4%) with `receipt_long`
            // 20 @64%; thread mode (3339:2334) = solid white, glyph #121212
            threads.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleAddThread}
                accessibilityLabel="Add a thread"
                style={styles.threadBtnOn}
              >
                <Icons family="MaterialSymbolsRounded" name="receipt_long" size={20} color="#121212" />
              </TouchableOpacity>
            ) : (
              <GlassBackButton
                icon="receipt_long"
                iconSize={20}
                onPress={handleAddThread}
                accessibilityLabel="Add a thread"
              />
            )
          }
        />
      )}
      footerUnScrollable={() =>
        isPoll ? (
          // Figma Publish-A-Poll footer (7572:11759): Publish (48 tall, FILL);
          // the draft and schedule buttons are removed (client, Nov 2026 —
          // the starting date / hour fields schedule the poll)
          <ScreenFooter>
            <CustomButton
              title={"Publish"}
              color={COLORS.primaryColor}
              height={48}
              fontSize={18}
              fontFamily={fonts.medium}
              onPress={handleSubmit}
              loading={isSubmitting || imgLoading}
              disabled={isSubmitting || imgLoading}
            />
          </ScreenFooter>
        ) : (
        // the shared footer box: Figma pad 12 / 12 / safe-area, so the
        // button and the footer blur match every other screen
        <ScreenFooter>
          <CustomButton
            // Figma footer button: 48 tall, Medium 18
            height={48}
            title={editMode ? "Update Post" : "Publish"}
            color={COLORS.primaryColor}
            fontSize={18}
            fontFamily={fonts.medium}
            onPress={handleSubmit}
            loading={isSubmitting || imgLoading}
            disabled={isSubmitting || imgLoading}
          />

          {/* <CustomButton
              title={"cancel"}
              color={COLORS.white}
              fontSize={16}
              backgroundColor={"#FFFFFF0A"}
              fontFamily={fonts.medium}
              onPress={() => {
                navigation.goBack();
              }}
            /> */}
        </ScreenFooter>
        )
      }
    >
      <ScreenScrollView showsVerticalScrollIndicator={false}>
        {/* starts below the floating blurred header */}
        <ScreenHeaderSpacer />
        {/* <CustomText
          label={editMode ? "Edit Post" : "Create Post"}
          fontFamily={fonts.semiBold}
          fontSize={24}
        />
        <CustomText
          fontSize={fonts.regular}
          label={"Please fill all the details below for better referencing."}
          color={COLORS.subtitle}
          marginBottom={3  }
        /> */}

        {/* WHAT'S HAPPENING, and with threads the Figma Publish-A-Post
            3339:1910 layout: a 16-wide rail (16 dots, white 16%, 1pt line,
            4 apart) · 16 · the boxes ("#1", "#2"… Medium 12 @64%, 319 tall),
            each with its counter 6 under it; 16 · 1px white 4% divider · 16
            between threads. Dots: top of the first box, on every divider,
            and level with the last counter. */}
        <View style={hasThreads ? styles.threadRow : null}>
          {hasThreads ? (
            <View pointerEvents="none" style={[styles.rail, { height: threadsH || undefined }]}>
              {railDots.map((y, i) => (
                <View key={`d${i}`} style={[styles.dot, styles.railDot, { top: y }]} />
              ))}
              {railDots.slice(1).map((y, i) => (
                <View
                  key={`l${i}`}
                  style={[
                    styles.railLine,
                    { top: railDots[i] + 16 + 4, height: Math.max(0, y - railDots[i] - 16 - 8) },
                  ]}
                />
              ))}
            </View>
          ) : null}
          <View
            // explicit width: as a flex child it took the whole row and ran
            // off the right edge
            style={hasThreads ? [styles.threadContent, { width: screenWidth - 24 - 32 }] : null}
            onLayout={hasThreads ? (e) => setThreadsH(e.nativeEvent.layout.height) : undefined}
          >
              <CustomInput
                multiline
                withLabel={hasThreads ? "#1" : "WHAT'S HAPPENING"}
                // Figma Publish-A-Poll box: 308 tall. Post box: 351 (319 in
                // a thread), growing with the text up to the full screen
                // (multi-line input). Text Medium 14 in both (Figma).
                height={isPoll ? 308 : postBoxHeight}
                marginBottom={6}
                inputTextStyle={{ fontSize: 14, fontFamily: fonts.medium }}
                // no expand in a thread: the narrower box can't fit chips +
                // two circles (Figma's thread frame overlaps them)
                // expanded → the same circle minimizes it back (client, Dec 2)
                onExpandPress={
                  isPoll || hasThreads
                    ? undefined
                    : descExpanded
                    ? () => setDescExpanded(false)
                    : postBoxHeight >= postBoxMax
                    ? undefined
                    : () => setDescExpanded(true)
                }
                expanded={descExpanded}
                value={description}
                onChangeText={(raw) => {
                  // one backspace inside "@Name" drops the whole mention
                  const t = backspaceMention(description, raw, textMentions.map((m) => m.name));
                  setDescription(t);
                  if (readMentionQuery(t) === null) setMentionClosed(false);
                }}
                placeholder="What's on your mind?"
                error={errors.description}
                publishPost
                enableMentionHighlight
                mentionNames={textMentions.map((m) => m.name)}
                mentionAvatars={mentionPics}
                onMicPress={dictation.toggle}
                micActive={dictation.listening}
              />

              {/* the text's height for the growing box: a hidden copy with the
                  field's font and width (the TextInput's own
                  onContentSizeChange doesn't fire for this multiline field) */}
              {!isPoll ? (
                <View
                  pointerEvents="none"
                  // the field's text width: 99% of the box minus its 12 left pad, minus
                  // the field's own 12 right pad
                  style={[styles.measureBox, { width: (screenWidth - 24 - (hasThreads ? 32 : 0) - 12) * 0.99 - 12 }]}
                >
                  <Text
                    style={styles.measureText}
                    onLayout={(e) => setDescContentH(e.nativeEvent.layout.height)}
                  >
                    {`${description || ""}\u200b`}
                  </Text>
                </View>
              ) : null}
              <ErrorComponent
                errorTitle={`${description?.length}/${POST_TEXT_MAX} characters.`}
                color={
                  description?.length > POST_TEXT_MAX ? "#EE1045" : colors.textSecondary
                }
              />
              {/* the post being responded to, quoted under the caption */}
              {respondTo ? <QuotedPostCard post={respondTo} style={{ marginTop: 12 }} /> : null}

              {threads.map((thread, index) => (
                <View
                  key={thread.id}
                  // the wrapper's y is in the column's space; its divider
                  // sits 16 below the wrapper top
                  onLayout={(e) => {
                    const y = e.nativeEvent.layout.y + 16;
                    setDividerYs((p) => (p[index] === y ? p : { ...p, [index]: y }));
                  }}
                >
                  <View style={[styles.threadDivider, { backgroundColor: colors.white04 }]} />
                  <CustomInput
                    multiline
                    withLabel={`#${index + 2}`}
                    height={POST_THREAD_BOX}
                    marginBottom={6}
                    inputTextStyle={{ fontSize: 14, fontFamily: fonts.medium }}
                    value={thread.description}
                    onChangeText={(text) => handleThreadChange(thread.id, text)}
                    placeholder="What's on your mind?"
                    publishPost
                  />
                  <View style={styles.threadMeta}>
                    <View style={styles.threadCounter}>
                      <ErrorComponent
                        errorTitle={`${thread.description.length}/${POST_TEXT_MAX} characters.`}
                        color={
                          thread.description.length > POST_TEXT_MAX
                            ? "#EE1045"
                            : colors.textSecondary
                        }
                      />
                    </View>
                    {/* not in Figma, kept so a thread can still be taken out */}
                    <TouchableOpacity
                      hitSlop={8}
                      onPress={() => handleRemoveThread(thread.id)}
                      style={styles.removeThreadButton}
                    >
                      <Icons family="MaterialSymbolsRounded" name="close" size={12} color={colors.textSecondary} />
                      <CustomText label="Remove" fontSize={12} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
          </View>
        </View>

        {/* Figma 3339:1503: 32 pill r100 white 4%, pad 0/10, gap 6 —
            add_circle 14 white 64% (exact vector; was a PNG) · Medium 12 */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleAddThread}
          style={[styles.addThread, { backgroundColor: colors.white04 }, hasThreads && { marginLeft: 32 }]}
        >
          <Svg width={14} height={14} viewBox="11 10 12 12">
            <Path d={ADD_CIRCLE_D} fill={colors.text} fillOpacity={0.64} />
          </Svg>
          <CustomText label="Add a thread" fontSize={12} fontFamily={fonts.medium} color={colors.text} />
        </TouchableOpacity>

        <Divider marginVertical={16} thickness={1} color={colors.white04} />

        {/* <View style={styles.rowBetween}>
          <View style={styles.rowflex}>
            <View style={styles.avatar} />
            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <CustomText label={"Display Name"} />
                <Image source={Images.verified} style={styles.verifiedIcon} />
              </View>
              <CustomText
                label={"username"}
                color={"rgba(255, 255, 255, 0.64)"}
              />
            </View>
          </View>

          <Image source={Images.moreIcon} style={styles.moreIcon} />
        </View> */}

        {/* <View style={[styles.rowflex, { gap: 4, marginTop: 4 }]}>
          <Image source={Images.arrowNext} style={{ height: 20, width: 20 }} />
          <CustomText
            label={"In Partnership with"}
            color={"rgba(255, 255, 255, 0.64)"}
            fontSize={12}
          />
          <View style={styles.rowflex}>
            <View
              style={{
                height: 16,
                width: 16,
                backgroundColor: "#FFFFFF29",
                borderRadius: 100,
              }}
            />

            <CustomText
              label={"Samsung Inc."}
              fontFamily={fonts.medium}
              marginLeft={4}
            />
          </View>
        </View> */}

        {uploadedImages?.length > 0 && (
          <View style={styles.imageContainer}>
            <ScrollView
              horizontal
              pagingEnabled={false}
              showsHorizontalScrollIndicator={false}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              decelerationRate="fast"
              snapToInterval={screenWidth - 32}
              snapToAlignment="center"
              disableIntervalMomentum={true}
              style={{ borderRadius: 16, overflow: "hidden" }}
            >
              {uploadedImages.map((imageUri, index) => (
                <View
                  key={index}
                  style={{
                    width: screenWidth - 32,
                    height: getAspectRatioStyle().height,
                  }}
                >
                  {uploadedMediaTypes[index] === "video" ? (
                    <Video
                      source={{ uri: imageUri }}
                      style={[
                        styles.post,
                        getAspectRatioStyle(),
                        getBorderRadiusStyle(index),
                      ]}
                      controls={false}
                      paused={index !== carouselIndex}
                      repeat={true}
                      muted={mutedVideos[index] || false}
                    />
                  ) : (
                    <ImageFast
                      source={{ uri: imageUri }}
                      style={[
                        styles.post,
                        getAspectRatioStyle(),
                        getBorderRadiusStyle(index),
                      ]}
                    />
                  )}

                  <View style={styles.topBlurContainer} pointerEvents="none">
                    <ProgressiveBlur
                      intensity={80}
                      direction="top"
                      tint="light"
                      height={80}
                      imageUri={imageUri}
                      style={{
                        borderTopLeftRadius:
                          getBorderRadiusStyle(index).borderTopLeftRadius,
                        borderTopRightRadius:
                          getBorderRadiusStyle(index).borderTopRightRadius,
                        borderBottomLeftRadius: 0,
                        borderBottomRightRadius: 0,
                      }}
                    />
                  </View>

                  <View style={styles.bottomBlurContainer} pointerEvents="none">
                    <ProgressiveBlur
                      intensity={80}
                      direction="bottom"
                      tint="light"
                      height={80}
                      imageUri={imageUri}
                      style={{
                        borderBottomLeftRadius:
                          getBorderRadiusStyle(index).borderBottomLeftRadius,
                        borderBottomRightRadius:
                          getBorderRadiusStyle(index).borderBottomRightRadius,
                        borderTopLeftRadius: 0,
                        borderTopRightRadius: 0,
                      }}
                    />
                  </View>
                </View>
              ))}
            </ScrollView>

            {uploadedMediaTypes[carouselIndex] === "video" && (
              <TouchableOpacity
                onPress={toggleMute}
                style={[styles.muteButton, { zIndex: 99 }]}
              >
                <Blur />
                <Icons
                  name={isCurrentVideoMuted() ? "volume-up" : "volume-off"}
                  family={"MaterialIcons"}
                  size={16}
                  color={colors.text}
                />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.CrossIcon, { zIndex: 99 }]}
              onPress={() => handleDeleteImage(carouselIndex)}
            >
              <Blur />
              <ImageFast
                resizeMode={"contain"}
                source={Images.delImage}
                style={styles.icon}
              />
            </TouchableOpacity>

            {uploadedImages?.length > 1 && (
              <View
                style={[
                  styles.rowSwipper,
                  {
                    position: "absolute",
                    bottom: 16,
                    overflow: "hidden",
                    zIndex: 99,
                  },
                ]}
              >
                <Blur
                  blurType="light"
                  blurAmount={12}
                  borderRadius={8}
                  reducedTransparencyFallbackColor="transparent"
                />
                {uploadedImages?.map((_, idx) => (
                  <View
                    key={`indicator-${idx}`}
                    style={[
                      styles.indicator,
                      idx === carouselIndex
                        ? styles.activeIndicator
                        : styles.inactiveIndicator,
                    ]}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        {uploadedImages?.length > 0 && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              marginVertical: 16,
            }}
          >
            {["1:1 ratio", "4:5 ratio", "16:9 ratio"].map((item, index) => {
              return (
                <TouchableOpacity
                  key={`ratio-${index}`}
                  onPress={() => setSize(item)}
                  style={[styles.ratio, size === item && styles.selected]}
                >
                  <CustomText
                    label={item}
                    fontSize={14}
                    fontFamily={fonts.medium}
                    color={size === item ? COLORS.black : colors.text}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        {errors.size && (
          <ErrorComponent errorTitle={errors.size} color="#EE1045" />
        )}

        {/* Image Upload Section */}
        <View style={styles.itemCard}>
          <View style={styles.imagesRow}>
            {/* Figma Publish-A-Post (2257:2527, client removed the outer
                frame on Dec 3): one 64 box, r12, 1pt white 4% dashed border
                (2 / 2) with the app's travelling-dash animation, add_a_photo
                20 @64% + "Add more" Medium 8 −3% @64% */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.addPic,
                { marginTop: uploadedImages?.length === 0 ? 8 : 0 },
              ]}
              onPress={() => setImageModal(true)}
              disabled={imgLoading}
            >
              <AnimatedDashedBorder
                color={colors.white04}
                borderRadius={12}
                dashLength={2}
                gapLength={2}
              />
              {imgLoading ? (
                <View style={styles.uploadingIndicator}>
                  <PscSpinner size="small" color={COLORS.white} />
                </View>
              ) : (
                <>
                  <Icons
                    family="MaterialSymbolsRoundedFilled"
                    name="add_a_photo"
                    size={20}
                    color={colors.iconMuted}
                  />
                  <CustomText
                    label="Add more"
                    fontSize={8}
                    letterSpacing={-0.24}
                    fontFamily={fonts.medium}
                    color={colors.iconMuted}
                    marginTop={4}
                  />
                </>
              )}
            </TouchableOpacity>

            {uploadedImages?.length > 0 && (
              <FlatList
                data={uploadedImages}
                keyExtractor={(item, idx) => `uploaded-${idx}`}
                horizontal
                showsHorizontalScrollIndicator={false}
                renderItem={({ item, index }) => (
                  <TouchableOpacity
                    onPress={() => setSelectedImageIndex(index)}
                    // Figma thumb: 64 frame, r12, 1pt stroke (white when
                    // picked, white 4% otherwise), pad 4, media 56 r8
                    style={[
                      styles.thumb,
                      {
                        borderColor:
                          selectedImageIndex === index
                            ? colors.text
                            : colors.white04,
                      },
                    ]}
                  >
                    {uploadedMediaTypes[index] === "video" ? (
                      // a video URL in an Image draws black: show its first
                      // frame (paused, muted player) instead
                      <View style={{ height: 56, width: 56, borderRadius: 8, overflow: "hidden" }}>
                        <Video
                          source={{ uri: item }}
                          style={{ height: 56, width: 56 }}
                          resizeMode="cover"
                          paused
                          muted
                          controls={false}
                        />
                      </View>
                    ) : (
                      <ImageFast
                        source={{ uri: item }}
                        style={{
                          height: 56,
                          width: 56,
                          borderRadius: 8,
                        }}
                      />
                    )}
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>

        {/* Image upload validation error */}
        {uploadedImages?.length === 0 && errors.images && (
          <ErrorComponent
            errorTitle="At least one image is required"
            color="#EE1045"
            marginTop={8}
          />
        )}

        {/* Publish-A-Poll (Figma): media → options → dates; the regular
            post's continuity / topic / age / hashtags / location /
            collaborators / sponsors fields are not part of a poll */}
        {isPoll ? (
          <>
            <Divider
              marginVertical={16}
              thickness={1}
              color={colors.white04}
            />
            <PollOptionsEditor
              options={pollOptions}
              onChange={(next) => {
                setPollOptions(next);
                if (errors.pollOptions) {
                  setErrors((prev) => ({ ...prev, pollOptions: undefined }));
                }
              }}
              error={errors.pollOptions}
              onMentionChange={setPollMention}
            />
          </>
        ) : (
          <>
          {/* Figma Publish-A-Post (3339:2371): the shared boxed toggle row
              + info line. Client (Dec 3): only shown when the post is a
              carousel (2+ media) — a single picture has nothing to link. */}
          {uploadedImages?.length > 1 ? (
            <View style={{ marginTop: 16, gap: 6 }}>
              <FieldToggleRow
                label={"MAKE IT CONTINUOUS"}
                value={makeItContinuous}
                setValue={setMakeItContinuous}
              />
              <ErrorComponent
                errorTitle={"One single collage that links all media together."}
              />
            </View>
          ) : null}
          <Divider marginVertical={18} color={colors.white04} thickness={1} />

          <CustomInputTextOnly
            onPress={() => setIsFilterModalVisible(true)}
            withLabel={"Topic"}
            placeholder={topic?.name || "Select Topic"}
            value={topic?.name}
            Isicon
            error={errors.topic}
          />
          <CustomInputTextOnly
            onPress={() => setIsAgeLimitModalVisible(true)}
            withLabel={"AGE RATING"}
            placeholder="Select Age Rating"
            value={ageRating}
            Isicon
            error={errors.ageRating}
          />

          {/* Hashtags Section */}

          {/* Hashtag Input with Add Button */}
          <View style={styles.hashtagInputContainer}>
            <View style={styles.hashtagInput}>
              <CustomInput
                value={currentHashtag}
                // comma / Enter adds the tag (spaces removed, lowercase)
                onChangeText={handleHashtagInput}
                placeholder="Add hashtag"
                onSubmitEditing={handleAddHashtag}
                withLabel={"Hashtags"}
                returnKeyType="Enter"
              />
            </View>
          </View>

          {/* Display Added Hashtags */}
          {hashtags.length > 0 && (
            <View style={styles.hashtagsContainer}>
              {hashtags.map((tag, index) => (
                <View key={`hashtag-${index}`} style={styles.hashtagChip}>
                  <CustomText
                    label={`#${tag}`}
                    color={colors.text}
                    fontSize={14}
                    fontFamily={fonts.medium}
                  />
                  <TouchableOpacity
                    onPress={() => handleRemoveHashtag(index)}
                    style={styles.removeHashtagButton}
                  >
                    <Image source={Images.crossGray} style={styles.closeIcon} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <CustomInputTextOnly
            onPress={() => setIsAddStepModal(true)}
            withLabel={"Location"}
            placeholder="Select Location"
            Isicon
            value={location?.address || ""}
            islocation
            iconSrc={Images.LocationArrow}
            error={errors.location}
          />

          <CustomInputTextOnly
            collabNames={collaborators.map((u) => u.firstName)}
            placeholder={"Click to select the Collaborators"}
            icColabe
            Isicon
            withLabel={"In COLLABORATION With"}
            onPress={() => {
              setSelectionType("collaborators");
              setSelectionVisible(true);
            }}
          />
          <ErrorComponent
            errorTitle={"Person working together on the same project or content."}
          />
          <CustomInputTextOnly
            collabNames={sponsors.map((u) => u.firstName)}
            icColabe
            placeholder={"Click to select the Sponsors"}
            marginTop={8}
            Isicon
            withLabel={"SPONSORED BY"}
            onPress={() => {
              setSelectionType("sponsors");
              setSelectionVisible(true);
            }}
          />
          <ErrorComponent
            errorTitle={
              "Organization supporting financially or with resources in exchange for promotion."
            }
          />
          </>
        )}
        <Divider marginVertical={16} color={colors.white04} thickness={1} />

        {isPoll ? (
          // Figma Publish-A-Poll: 2 × 2 fields (gap 8), gold calendar /
          // white clock icons, "July 7, 2025" · "10:00 AM"
          <View style={{ gap: 8 }}>
            <View style={styles.pollDateRow}>
              <View style={styles.flex1}>
                <CustomDatePicker
                  withLabel={"STARTING DATE"}
                  value={startDate}
                  setValue={(date) => {
                    setStartDate(date);
                    // keep the range valid: the poll can't end before it starts
                    setEndDate((end) =>
                      end && date && new Date(end) < new Date(date) ? date : end,
                    );
                  }}
                  placeholder="Select Date"
                  type="date"
                  // the poll can't start in the past (client: the picker let
                  // you move the day back)
                  minDate={new Date()}
                  // client: no full month name ("Nov 16, 2026")
                  dateFormat="MMM D, YYYY"
                  leadingIcon={{
                    name: "event",
                    filled: true,
                    color: COLORS.buttonColor,
                  }}
                />
              </View>
              <View style={styles.flex1}>
                <CustomDatePicker
                  withLabel={"HOUR"}
                  value={startTime}
                  setValue={(time) => setStartTime(time)}
                  placeholder="Select Time"
                  type="time"
                  leadingIcon={{ name: "schedule" }}
                />
              </View>
            </View>
            <View style={styles.pollDateRow}>
              <View style={styles.flex1}>
                <CustomDatePicker
                  withLabel={"ENDING DATE"}
                  value={endDate}
                  setValue={(date) => setEndDate(date)}
                  placeholder="Select Date"
                  type="date"
                  minDate={startDate || new Date()}
                  dateFormat="MMM D, YYYY"
                  leadingIcon={{
                    name: "event",
                    filled: true,
                    color: COLORS.buttonColor,
                  }}
                />
              </View>
              <View style={styles.flex1}>
                <CustomDatePicker
                  withLabel={"HOUR"}
                  value={endTime}
                  setValue={(time) => setEndTime(time)}
                  placeholder="Select Time"
                  type="time"
                  leadingIcon={{ name: "schedule" }}
                />
              </View>
            </View>
            <ErrorComponent
              errorTitle={"Date & time according to your location."}
              // Figma 7572:11706: row 12, cap 2 below its top; the 12pt line
              // box puts the cap 0.353 × 12 below the RN row top
              marginTop={2 - 0.353 * 12}
            />
          </View>
        ) : (
          <>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <CustomDatePicker
              withLabel={"STARTING ON"}
              value={startDate}
              setValue={(date) => setStartDate(date)}
              placeholder="Select Date"
              type="date"
              isIcon={true}
              width={"49%"}
            />
            <CustomDatePicker
              withLabel={"STARTING TIME"}
              value={startTime}
              setValue={(time) => setStartTime(time)}
              placeholder="Select Time"
              type="time"
              isIcon={true}
              width={"49%"}
            />
          </View>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 8,
            }}
          >
            <CustomDatePicker
              withLabel={"ENDING ON"}
              value={endDate}
              setValue={(date) => setEndDate(date)}
              placeholder="Select Date"
              type="date"
              isIcon={true}
              width={"49%"}
              // maxDate={null}
              minDate={startDate}
            />
            <CustomDatePicker
              withLabel={"ENDING TIME"}
              value={endTime}
              setValue={(time) => setEndTime(time)}
              placeholder="Select Time"
              type="time"
              isIcon={true}
              width={"49%"}
            />
          </View>

          <ErrorComponent
            marginTop={8}
            errorTitle={"Date & time according to your location."}
          />
          </>
        )}
        {errors.startDate || errors.endDate ? (
          <ErrorComponent
            errorTitle={errors.startDate || errors.endDate}
            color="#EE1045"
            marginTop={4}
          />
        ) : null}
        <Divider marginVertical={16} thickness={1} color={colors.white04} />

        <CustomDropdown
          withLabel={"AVAILABLE TO"}
          placeholder={
            availableTo.length > 0 ? availableTo.join(", ") : "Select options"
          }
          value={availableTo.length > 0 && availableTo.join(", ")}
          marginBottom={8}
          onPress={() => setIsAvailableToModalVisible(true)}
        />
        {errors.availableTo && <ErrorComponent error={errors.availableTo} />}

        {isPoll ? (
          // Figma Publish-A-Poll: boxed toggle rows, 8 apart
          <View style={{ gap: 8 }}>
            <FieldToggleRow
              label={"DOES IT CONTAIN AI?"}
              value={containsAI}
              setValue={setContainsAI}
            />
            {pollPermissionFields.map((field) => (
              <FieldToggleRow
                key={field.key}
                label={field.label}
                value={permissions[field.key]}
                setValue={(value) =>
                  setPermissions((prev) => ({ ...prev, [field.key]: value }))
                }
              />
            ))}
          </View>
        ) : (
          // Figma Publish-A-Post (2257:2684): the same boxed toggle rows as
          // the poll, 8 apart. Client (Dec 3): the old rows had a fixed-width
          // (80 %) text group centred in the box, so labels sat off the 12pt
          // padding and differed from every other toggle field.
          <View style={{ gap: 8 }}>
            {permissionFields.map((field) => (
              <FieldToggleRow
                key={field.key}
                label={field.label}
                value={permissions[field.key]}
                setValue={(value) =>
                  setPermissions((prev) => ({ ...prev, [field.key]: value }))
                }
              />
            ))}
          </View>
        )}

        <Divider marginVertical={16} thickness={1} color={colors.white04} />

        {/* Figma: the TOS confirmation is the same boxed toggle row */}
        <View style={{ marginBottom: 40 }}>
          <FieldToggleRow
            label={"I HEREBY CONFIRM THE POST IS WITHIN TOS"}
            value={tosConfirmation}
            setValue={setTosConfirmation}
          />
        </View>
        {errors.tosConfirmation && (
          <ErrorComponent
            errorTitle={errors.tosConfirmation}
            color="#EE1045"
            marginBottom={16}
          />
        )}

        <CustomModalGooglePlaces
          isVisible={isAddStepModal}
          onClose={() => setIsAddStepModal(false)}
          onLocationSelect={handleLocationSelect}
        />
        <FilterModal
          isVisible={isFilterModalVisible}
          onDisable={() => setIsFilterModalVisible(false)}
          title="Select A Topic"
          subtitle="Select your filters"
          filters={topics}
          onItemPress={(item) => {
            setTopic(item);
            setIsFilterModalVisible(false);
          }}
        />
        <FilterModal
          isVisible={isAgeLimitModalVisible}
          onDisable={() => setIsAgeLimitModalVisible(false)}
          title="Select Age Limit"
          subtitle="Choose age restriction"
          filters={ageLimt}
          onItemPress={(item) => {
            const age = item?.name ?? item;
            setAgeRating(age);
            setIsAgeLimitModalVisible(false);
          }}
        />

        <FilterModal
          isVisible={isContentRatingModalVisible}
          onDisable={() => setIsContentRatingModalVisible(false)}
          title="Select Visibility"
          subtitle="Who can view this post"
          filters={Rating}
          onItemPress={(item) => {
            const rating = item?.name ?? item;
            setContentRating(rating);
            setIsContentRatingModalVisible(false);
          }}
        />
        <FilterModal
          isVisible={isAvailableToModalVisible}
          onDisable={() => setIsAvailableToModalVisible(false)}
          title="Available To"
          subtitle="Select who can access"
          filters={availableToOptions}
          // one audience at a time (radio + Confirm)
          multiSelect={true}
          singleSelect={true}
          selectedItems={availableTo.slice(0, 1)}
          onConfirm={(selectedItems) => {
            // tapping the chosen row again clears it — keep the current one
            if (selectedItems?.length) setAvailableTo(selectedItems.slice(0, 1));
          }}
        />

        <PeopleSelection
          isVisible={selectionVisible}
          onClose={() => setSelectionVisible(false)}
          selectionType={selectionType}
          initialSelected={
            selectionType === "collaborators" ? collaborators : sponsors
          }
          onConfirm={(selectedUsers) => {
            if (selectionType === "collaborators") {
              setCollaborators(selectedUsers);
            } else {
              setSponsors(selectedUsers);
            }
          }}
        />

        {/* Image Upload Modal */}
        <UploadImageCustom
          multiple
          images={uploadedImages}
          camera={camera}
          onDelete={handleDeleteImage}
          imageModal={imageModal}
          imgLoading={imgLoading}
          handleChange={handleImageChange}
          handleCapture={handleCapture}
          setImageModal={setImageModal}
        />
        {/* content ends above the floating footer */}
        <ScreenFooterSpacer />
      </ScreenScrollView>
    </ScreenWrapper>
    {activeMention ? (
      <MentionCard
        floating
        query={activeMention.query}
        onSelect={activeMention.onSelect}
        onClose={activeMention.onClose}
      />
    ) : null}
    </View>
  );
};

export default CreatePost;

const createStyles = (colors, isDark) =>
  StyleSheet.create({
  measureBox: { position: "absolute", left: 0, top: 0, opacity: 0 },
  // same explicit line height as the field (CustomInput mentionLineHeight)
  // so the growing box follows the text line for line
  measureText: { fontSize: 14, lineHeight: 20, fontFamily: fonts.medium, padding: 0, margin: 0 },
  addThread: {
    alignSelf: "flex-start",
    height: 32,
    paddingHorizontal: 10,
    gap: 6,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
  },
  threadBtnOn: {
    width: 40,
    height: 40,
    borderRadius: 100,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
    pollFooter: {
      paddingHorizontal: 12,
      paddingTop: 8,
      marginBottom: 20,
      gap: 8,
    },
    pollDateRow: {
      flexDirection: "row",
      gap: 8,
    },
    flex1: {
      flex: 1,
    },
    imageContainer: {
      borderWidth: 4,
      borderColor: colors.white04,
      borderRadius: 20,
      padding: 2,
      position: "relative",
      marginTop: 8,
      overflow: "hidden",
    },

    itemCard: {},
    imagesRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    row: {
      flexDirection: "row",
      backgroundColor: colors.white04,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      height: 56,
    },
    post: {
      borderRadius: 16,
      width: "100%",
      resizeMode: "cover",
      overflow: "hidden",
    },
    topBlurContainer: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      overflow: "hidden",
      zIndex: 1,
      width: "100%",
    },
    bottomBlurContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      overflow: "hidden",
      zIndex: 1,
      width: "100%",
    },
    blurView: {
      height: 68,
      position: "absolute",
      top: 5,
      width: "100%",
      left: 5,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      overflow: "hidden",
      opacity: 0.8,
    },
    gradient: {
      height: 68,
      position: "absolute",
      top: 5,
      left: 5,
      width: "100%",
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      overflow: "hidden",
    },
    addPic: {
      width: 64,
      height: 64,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 6,
    },
    thumb: {
      width: 64,
      height: 64,
      padding: 3, // 4 inside the 1pt stroke
      borderRadius: 12,
      borderWidth: 1,
      marginRight: 6,
    },

    blurViewend: {
      height: 68,
      position: "absolute",
      width: "100%",
      bottom: 5,
      left: 5,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
      overflow: "hidden",
      opacity: 0.8,
    },
    gradientend: {
      height: 68,
      position: "absolute",
      bottom: 5,
      width: "100%",
      left: 5,
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
      overflow: "hidden",
    },

    CrossIcon: {
      position: "absolute",
      overflow: "hidden",
      top: 16,
      right: 16,
      borderRadius: 100,
      height: 36,
      width: 36,
      justifyContent: "center",
      alignItems: "center",
      zIndex: 99,
      // borderWidth: 1,
      // borderColor: "rgba(255, 255, 255, 0.16)",
    },

    muteButton: {
      position: "absolute",
      bottom: 16,
      left: 16,
      paddingHorizontal: 10,
      height: 32,
      width: 36,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.white04,
      borderRadius: 99,
      overflow: "hidden",
      zIndex: 100,
    },

    blurViewIcon: {
      overflow: "hidden",
      borderRadius: 100,
    },
    icon: {
      width: 20,
      height: 20,
    },

    innerborder: {
      borderWidth: 1,
      borderColor: colors.white04,
      borderRadius: 12,
      borderStyle: "dashed",
      height: 50,
      width: 50,
      justifyContent: "center",
      alignItems: "center",
    },

    ratio: {
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 8,
      marginRight: 8,
      backgroundColor: colors.white04,
      height: 32,
      paddingHorizontal: 10,
    },

    selected: {
      backgroundColor: "#FFFF",
      paddingHorizontal: 10,
      height: 32,
    },

    rowBetween: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    avatar: {
      height: 32,
      width: 32,
      borderRadius: 99,
      backgroundColor: colors.surfaceAlt,
    },
    userInfo: {
      marginLeft: 8,
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    verifiedIcon: {
      height: 14,
      width: 14,
      marginLeft: 4,
    },
    moreIcon: {
      height: 32,
      width: 32,
      marginLeft: 8,
    },
    wrapper: {
      gap: 4,
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
      marginTop: 10,
    },
    cardBg: {
      backgroundColor: colors.surfaceAlt,
      padding: 10,
      borderRadius: 99,
    },
    rowSwipper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginVertical: 8,
      alignSelf: "center",
      borderWidth: 1,
      borderColor: isDark ? "#FFFFFF29" : "rgba(18, 18, 18, 0.16)",
      padding: 4,
      borderRadius: 100,
      overflow: "hidden",
    },
    rowButtons: {
      flexDirection: "row",
      alignItems: "center",
      // justifyContent: "space-between",
      gap: 6,
      paddingVertical: 4,
    },
    indicator: {
      height: 6,
      borderRadius: 100,
    },
    activeWidth: {
      width: 32,
      height: 8,
    },
    activeIndicator: {
      width: 32,
      backgroundColor: colors.text,
      height: 8,
    },
    inactiveIndicator: {
      width: 8,
      height: 8,
      backgroundColor: isDark ? "#FFFFFF7A" : "rgba(18, 18, 18, 0.32)",
    },

    rowflex: {
      flexDirection: "row",
      alignItems: "center",
    },

    // Hashtag Styles
    hashtagInputContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    hashtagInput: {
      flex: 1,
    },
    addHashtagButton: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 99,
      justifyContent: "center",
      alignItems: "center",
      height: 48,
      width: 48,
      marginBottom: 8,
    },
    hashtagsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 8,
    },
    hashtagChip: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#A1937529",
      borderRadius: 20,
      paddingVertical: 6,
      paddingHorizontal: 12,
      gap: 6,
    },
    removeHashtagButton: {
      width: 16,
      height: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    closeIcon: {
      width: 12,
      height: 12,
      tintColor: colors.text,
    },
    uploadingIndicator: {
      justifyContent: "center",
      alignItems: "center",
    },

    // Thread Styles
    threadContainer: {
      marginBottom: 0,
    },
    threadRow: {
      flexDirection: "row",
      gap: 16,
      // the rail takes its height from the column (threadsH); with the
      // default stretch the old rail height kept the column tall after a
      // thread was removed, so the column never reported its new height and
      // the rail's line + dot to the removed box stayed (client, Dec 2)
      alignItems: "flex-start",
    },
    rail: {
      width: 16,
    },
    railDot: {
      position: "absolute",
      left: 0,
    },
    railLine: {
      position: "absolute",
      left: 7.5,
      width: 1,
      backgroundColor: isDark ? COLORS.white16 : "rgba(18, 18, 18, 0.16)",
    },
    dot: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: isDark ? COLORS.white16 : "rgba(18, 18, 18, 0.16)",
    },
    threadContent: {},
    threadDivider: {
      height: 1,
      marginVertical: 16,
    },
    threadCounter: { flex: 1, minWidth: 0 },
    threadMeta: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    removeThreadButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
  });

// Figma 3339:1503 add_circle (outline), in the pill's own coordinates
const ADD_CIRCLE_D =
  "M16.417 16.5834V18.3334C16.417 18.4986 16.4729 18.6372 16.5847 18.749C16.6965 18.8608 16.835 18.9167 17.0003 18.9167C17.1656 18.9167 17.3041 18.8608 17.416 18.749C17.5278 18.6372 17.5837 18.4986 17.5837 18.3334V16.5834H19.3337C19.4989 16.5834 19.6375 16.5275 19.7493 16.4156C19.8611 16.3038 19.917 16.1653 19.917 16C19.917 15.8347 19.8611 15.6962 19.7493 15.5844C19.6375 15.4726 19.4989 15.4167 19.3337 15.4167H17.5837V13.6667C17.5837 13.5014 17.5278 13.3629 17.416 13.2511C17.3041 13.1393 17.1656 13.0834 17.0003 13.0834C16.835 13.0834 16.6965 13.1393 16.5847 13.2511C16.4729 13.3629 16.417 13.5014 16.417 13.6667V15.4167H14.667C14.5017 15.4167 14.3632 15.4726 14.2514 15.5844C14.1396 15.6962 14.0837 15.8347 14.0837 16C14.0837 16.1653 14.1396 16.3038 14.2514 16.4156C14.3632 16.5275 14.5017 16.5834 14.667 16.5834H16.417ZM17.0003 21.8334C16.1934 21.8334 15.435 21.6802 14.7253 21.374C14.0156 21.0677 13.3982 20.6521 12.8732 20.1271C12.3482 19.6021 11.9326 18.9847 11.6264 18.275C11.3201 17.5653 11.167 16.807 11.167 16C11.167 15.1931 11.3201 14.4347 11.6264 13.725C11.9326 13.0153 12.3482 12.3979 12.8732 11.8729C13.3982 11.3479 14.0156 10.9323 14.7253 10.6261C15.435 10.3198 16.1934 10.1667 17.0003 10.1667C17.8073 10.1667 18.5656 10.3198 19.2753 10.6261C19.985 10.9323 20.6024 11.3479 21.1274 11.8729C21.6524 12.3979 22.068 13.0153 22.3743 13.725C22.6805 14.4347 22.8337 15.1931 22.8337 16C22.8337 16.807 22.6805 17.5653 22.3743 18.275C22.068 18.9847 21.6524 19.6021 21.1274 20.1271C20.6024 20.6521 19.985 21.0677 19.2753 21.374C18.5656 21.6802 17.8073 21.8334 17.0003 21.8334ZM17.0003 20.6667C18.3031 20.6667 19.4066 20.2146 20.3107 19.3104C21.2149 18.4063 21.667 17.3028 21.667 16C21.667 14.6972 21.2149 13.5938 20.3107 12.6896C19.4066 11.7854 18.3031 11.3334 17.0003 11.3334C15.6975 11.3334 14.5941 11.7854 13.6899 12.6896C12.7857 13.5938 12.3337 14.6972 12.3337 16C12.3337 17.3028 12.7857 18.4063 13.6899 19.3104C14.5941 20.2146 15.6975 20.6667 17.0003 20.6667Z";
