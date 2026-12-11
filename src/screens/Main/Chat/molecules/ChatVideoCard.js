import { useIsFocused } from "@react-navigation/native";
import { memo, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Video from "react-native-video";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import { GlassSurface } from "../../../../components/GlassBackButton";
import Icons from "../../../../components/Icons";
import PscLoader from "../../../../components/PscLoader";

/**
 * Figma Chat page "Inbox_General-Default" 2212:6975 video messages
 * (8948:13561 landscape, 8948:13584 portrait). Frame r20 pad 4 with the
 * sent gradient (white 4% → 20%), video r16, pad 8 inside:
 *  · 16:9 — 260 × 160 card: same 152 height as a picture, the width
 *    follows the video, capped at the bubble's max width (client: "same
 *    height, or if too wide the maximum width for message bubbles")
 *  · 9:16 — 135 wide (client: "same width"), height from the video (≤ 240)
 *  · top right: duration chip 24 (pad 2/8, r100, white 16% + blur 28,
 *    Medium 12 −2% white)
 *  · bottom: play 40 (play_arrow 24) left · volume 40 (volume_up 20)
 *    right — white 16% + background blur 28, white glyphs
 * Plays inline (no native controls: their spinner was the iOS one, client
 * Dec 10); while the video loads / buffers the PSC loader shows.
 */
const PAD = 4; // frame padding
const IN = 8; // controls inset
const MAX_W = 280; // message bubble max width
const LAND_H = 152; // picture height (160 card)
const PORT_W = 127; // 135 card
const PORT_MAX_H = 232; // 240 card

export const videoBoxSize = (aspect) => {
  const a = aspect > 0 ? aspect : 9 / 16;
  if (a >= 1) {
    return { width: Math.round(Math.min(MAX_W - PAD * 2, Math.max(LAND_H, LAND_H * a))), height: LAND_H };
  }
  return { width: PORT_W, height: Math.round(Math.min(PORT_MAX_H, Math.max(LAND_H, PORT_W / a))) };
};

const clock = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const Glass = ({ size = 40, onPress, children, label }) => (
  <TouchableOpacity
    activeOpacity={0.7}
    onPress={onPress}
    hitSlop={4}
    accessibilityLabel={label}
    style={[styles.glass, { width: size, height: size }]}
  >
    <GlassSurface glass={false} blurAmount={28} fill="rgba(255, 255, 255, 0.16)" />
    {children}
  </TouchableOpacity>
);

const ChatVideoCard = ({
  uri,
  dimensions, // { width, height } sent with the message
  duration: durationProp, // seconds
  sending, // still uploading
  gradientColors, // sent frame gradient
  galleryTag, // node shown top-centre ("From the gallery")
  onLongPress,
}) => {
  const isFocused = useIsFocused();
  const videoRef = useRef(null);
  const known = Number(dimensions?.width) > 0 && Number(dimensions?.height) > 0
    ? dimensions.width / dimensions.height
    : 0;
  const [aspect, setAspect] = useState(known);
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [duration, setDuration] = useState(Number(durationProp) || 0);
  const [position, setPosition] = useState(0);

  // the saved message brings the size once the upload is done
  useEffect(() => {
    if (known > 0) setAspect(known);
  }, [known]);

  // leaving the chat (or another screen on top) stops the video
  useEffect(() => {
    if (!isFocused) setPaused(true);
  }, [isFocused]);

  const box = videoBoxSize(aspect);
  const playing = !paused;
  const showLoader = !!sending || !loaded || (playing && buffering);
  // the duration chip and the centred gallery tag would overlap on narrow
  // cards: the tag wins there
  const showDuration = duration > 0 && (!galleryTag || box.width >= 200);

  const toggle = () => {
    if (sending) return;
    setPaused((p) => !p);
  };

  return (
    <View style={[styles.frame, { width: box.width + PAD * 2, height: box.height + PAD * 2 }]}>
      <LinearGradient pointerEvents="none" colors={gradientColors} style={StyleSheet.absoluteFill} />
      <Pressable
        onPress={toggle}
        onLongPress={onLongPress}
        delayLongPress={280}
        style={[styles.video, { width: box.width, height: box.height }]}
      >
        {uri ? (
          <Video
            ref={videoRef}
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            paused={paused || !isFocused}
            muted={muted}
            controls={false}
            repeat={false}
            // sound on must play with the iPhone on silent (same as the feed)
            ignoreSilentSwitch={muted ? "obey" : "ignore"}
            playInBackground={false}
            playWhenInactive={false}
            onLoad={(e) => {
              setLoaded(true);
              if (Number(e?.duration) > 0) setDuration(e.duration);
              const ns = e?.naturalSize || {};
              let w = Number(ns.width) || 0;
              let h = Number(ns.height) || 0;
              // rotated recordings report landscape sizes with a portrait flag
              if (ns.orientation === "portrait" && w > h) [w, h] = [h, w];
              if (!known && w > 0 && h > 0) setAspect(w / h);
            }}
            onBuffer={(e) => setBuffering(!!e?.isBuffering)}
            onProgress={(e) => setPosition(Number(e?.currentTime) || 0)}
            onEnd={() => {
              setPaused(true);
              setPosition(0);
              videoRef.current?.seek?.(0);
            }}
            onError={() => setLoaded(true)}
          />
        ) : null}

        {galleryTag ? (
          <View pointerEvents="none" style={styles.galleryWrap}>
            {galleryTag}
          </View>
        ) : null}

        {showDuration ? (
          <View pointerEvents="none" style={styles.duration}>
            <GlassSurface glass={false} blurAmount={28} fill="rgba(255, 255, 255, 0.16)" />
            <CustomText
              label={clock(playing || position > 0 ? duration - position : duration)}
              fontSize={12}
              fontFamily={fonts.medium}
              letterSpacing={-0.24}
              color="#FFFFFF"
            />
          </View>
        ) : null}

        {showLoader ? (
          <View pointerEvents="none" style={styles.loader}>
            <PscLoader size={32} color="#FFFFFF" />
          </View>
        ) : null}

        <View pointerEvents="box-none" style={styles.controls}>
          <Glass onPress={toggle} label={playing ? "Pause video" : "Play video"}>
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name={playing ? "pause" : "play_arrow"}
              size={24}
              color="#FFFFFF"
            />
          </Glass>
          <Glass onPress={() => setMuted((m) => !m)} label={muted ? "Turn sound on" : "Mute"}>
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name={muted ? "volume_off" : "volume_up"}
              size={20}
              color="#FFFFFF"
            />
          </Glass>
        </View>
      </Pressable>
    </View>
  );
};

export default memo(ChatVideoCard);

const styles = StyleSheet.create({
  frame: {
    borderRadius: 20,
    padding: PAD,
    overflow: "hidden",
  },
  video: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "rgba(0, 0, 0, 0.2)",
  },
  glass: {
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  galleryWrap: {
    position: "absolute",
    top: IN,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  duration: {
    position: "absolute",
    top: IN,
    right: IN,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    position: "absolute",
    left: IN,
    right: IN,
    bottom: IN,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
