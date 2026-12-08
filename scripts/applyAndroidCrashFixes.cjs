const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function patch(file, marker, original, replacement) {
  const target = path.join(root, file);
  const source = fs.readFileSync(target, 'utf8');
  if (source.includes(marker)) return;
  if (!source.includes(original)) throw new Error(`Review Android crash patch after dependency update: ${file}`);
  fs.writeFileSync(target, source.replace(original, replacement));
}
patch('node_modules/@react-native-community/blur/android/src/main/java/com/reactnativecommunity/blurview/BlurViewManagerImpl.java', 'initializeWhenActivityAvailable', `    View decorView = Objects
      .requireNonNull(ctx.getCurrentActivity())
      .getWindow()
      .getDecorView();
    blurView
      .setupWith(decorView.findViewById(android.R.id.content))
      .setFrameClearDrawable(decorView.getBackground())
      .setBlurRadius(defaultRadius);`, `    // initializeWhenActivityAvailable: Activity may be absent during React mounting.
    if (!initializeBlur(blurView, ctx)) {
      blurView.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
        @Override public void onViewAttachedToWindow(View view) {
          if (initializeBlur(blurView, ctx)) blurView.removeOnAttachStateChangeListener(this);
        }
        @Override public void onViewDetachedFromWindow(View view) {}
      });
    }`);
patch('node_modules/@react-native-community/blur/android/src/main/java/com/reactnativecommunity/blurview/BlurViewManagerImpl.java', 'private static boolean initializeBlur', '  public static void setRadius(BlurView view, int radius) {', `  private static boolean initializeBlur(BlurView blurView, ThemedReactContext ctx) {
    android.app.Activity activity = ctx.getCurrentActivity();
    if (activity == null || activity.isFinishing() || activity.isDestroyed()) return false;
    View decorView = activity.getWindow().getDecorView();
    android.view.ViewGroup content = decorView.findViewById(android.R.id.content);
    if (content == null) return false;
    blurView.setupWith(content)
      .setFrameClearDrawable(decorView.getBackground())
      .setBlurRadius(defaultRadius);
    return true;
  }

  public static void setRadius(BlurView view, int radius) {`);
patch('node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/service/MusicService.kt', 'guardTemporaryForegroundNotification', '        startForeground(EMPTY_NOTIFICATION_ID, notification)', `        // guardTemporaryForegroundNotification: a sticky restart may run in background.
        if (isForegroundService()) return
        try {
            startForeground(EMPTY_NOTIFICATION_ID, notification)
        } catch (error: Exception) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                error is ForegroundServiceStartNotAllowedException) {
                Timber.w(error, "Android deferred temporary foreground notification while app is backgrounded")
                return
            }
            throw error
        }`);
patch('node_modules/@react-native-community/blur/android/src/main/java/com/reactnativecommunity/blurview/BlurViewManagerImpl.java', 'pendingBlurRadii', '  public static final int defaultSampling = 10;', `  public static final int defaultSampling = 10;
  private static final java.util.WeakHashMap<BlurView, Integer> pendingBlurRadii = new java.util.WeakHashMap<>();`);
patch('node_modules/@react-native-community/blur/android/src/main/java/com/reactnativecommunity/blurview/BlurViewManagerImpl.java', 'setBlurRadius(pendingBlurRadii', '      .setBlurRadius(defaultRadius);', '      .setBlurRadius(pendingBlurRadii.containsKey(blurView) ? pendingBlurRadii.get(blurView) : defaultRadius);');
patch('node_modules/@react-native-community/blur/android/src/main/java/com/reactnativecommunity/blurview/BlurViewManagerImpl.java', 'pendingBlurRadii.put', '    view.setBlurRadius(radius);', '    pendingBlurRadii.put(view, radius);\n    view.setBlurRadius(radius);');
