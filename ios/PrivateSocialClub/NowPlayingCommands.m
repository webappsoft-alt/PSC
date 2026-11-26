// PSC: lock-screen / Control Center transport buttons for the radio player.
//
// react-native-video registers ±10 s skip commands, so iOS showed the
// "10" seek buttons. The client's reference (Apple Music on the lock screen)
// shows previous / next instead. While a radio plays, JS calls
// enableTrackCommands: the skip commands are disabled (iOS then draws the
// previous / next track buttons) and their presses are sent to JS, which
// moves to the previous / next radio in the strip the radio came from.
// disableTrackCommands restores react-native-video's default (post videos).

#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#import <MediaPlayer/MediaPlayer.h>

@interface NowPlayingCommands : RCTEventEmitter <RCTBridgeModule>
@end

@implementation NowPlayingCommands {
  BOOL _hasListeners;
  id _nextTarget;
  id _previousTarget;
}

RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[ @"nowPlayingNext", @"nowPlayingPrevious" ];
}

- (void)startObserving
{
  _hasListeners = YES;
}

- (void)stopObserving
{
  _hasListeners = NO;
}

RCT_EXPORT_METHOD(enableTrackCommands:(BOOL)hasPrevious hasNext:(BOOL)hasNext)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    MPRemoteCommandCenter *center = [MPRemoteCommandCenter sharedCommandCenter];
    center.skipForwardCommand.enabled = NO;
    center.skipBackwardCommand.enabled = NO;

    __weak NowPlayingCommands *weakSelf = self;
    if (self->_nextTarget == nil) {
      self->_nextTarget = [center.nextTrackCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
        NowPlayingCommands *strongSelf = weakSelf;
        if (strongSelf && strongSelf->_hasListeners) {
          [strongSelf sendEventWithName:@"nowPlayingNext" body:@{}];
        }
        return MPRemoteCommandHandlerStatusSuccess;
      }];
    }
    if (self->_previousTarget == nil) {
      self->_previousTarget = [center.previousTrackCommand addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
        NowPlayingCommands *strongSelf = weakSelf;
        if (strongSelf && strongSelf->_hasListeners) {
          [strongSelf sendEventWithName:@"nowPlayingPrevious" body:@{}];
        }
        return MPRemoteCommandHandlerStatusSuccess;
      }];
    }
    center.nextTrackCommand.enabled = hasNext;
    center.previousTrackCommand.enabled = hasPrevious;
  });
}

RCT_EXPORT_METHOD(disableTrackCommands)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    MPRemoteCommandCenter *center = [MPRemoteCommandCenter sharedCommandCenter];
    if (self->_nextTarget != nil) {
      [center.nextTrackCommand removeTarget:self->_nextTarget];
      self->_nextTarget = nil;
    }
    if (self->_previousTarget != nil) {
      [center.previousTrackCommand removeTarget:self->_previousTarget];
      self->_previousTarget = nil;
    }
    center.nextTrackCommand.enabled = NO;
    center.previousTrackCommand.enabled = NO;
    center.skipForwardCommand.enabled = YES;
    center.skipBackwardCommand.enabled = YES;
  });
}

@end
