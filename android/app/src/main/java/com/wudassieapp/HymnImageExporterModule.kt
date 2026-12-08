package com.wudassieapp

import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import java.io.File
import java.util.Base64

class HymnImageExporterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "HymnImageExporter"

  private fun decodeBase64(base64: String): ByteArray {
    val cleaned = base64.substringAfter("base64,", base64)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Base64.getDecoder().decode(cleaned)
    } else {
      android.util.Base64.decode(cleaned, android.util.Base64.DEFAULT)
    }
  }

  private fun normalizeFileName(fileName: String): String {
    val safe = fileName.replace(Regex("[^\\p{L}\\p{N}._-]"), "-")
    return if (Regex("\\.(png|jpe?g|webp|gif)$", RegexOption.IGNORE_CASE).containsMatchIn(safe)) safe else "$safe.png"
  }

  private fun writeImageToDownloads(base64: String, fileName: String): String {
    val bytes = decodeBase64(base64)
    val displayName = normalizeFileName(fileName)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val resolver = reactContext.contentResolver
      val values = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, displayName)
        put(MediaStore.Downloads.MIME_TYPE, when (displayName.substringAfterLast('.').lowercase()) {
          "jpg", "jpeg" -> "image/jpeg"
          "webp" -> "image/webp"
          "gif" -> "image/gif"
          else -> "image/png"
        })
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Mezmur")
        put(MediaStore.Downloads.IS_PENDING, 1)
      }
      val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw IllegalStateException("Could not create image in Downloads")

      resolver.openOutputStream(uri)?.use { stream ->
        stream.write(bytes)
      } ?: throw IllegalStateException("Could not open Downloads output stream")

      values.clear()
      values.put(MediaStore.Downloads.IS_PENDING, 0)
      resolver.update(uri, values, null, null)
      return uri.toString()
    }

    val directory = File(
      Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
      "Mezmur"
    )
    if (!directory.exists() && !directory.mkdirs()) {
      throw IllegalStateException("Could not create Mezmur Downloads folder")
    }

    val imageFile = File(directory, displayName)
    imageFile.writeBytes(bytes)
    return Uri.fromFile(imageFile).toString()
  }

  @ReactMethod
  fun shareImage(base64: String, fileName: String, promise: Promise) {
    try {
      val bytes = decodeBase64(base64)
      val imageFile = File(reactContext.cacheDir, normalizeFileName(fileName))
      imageFile.writeBytes(bytes)

      val uri = FileProvider.getUriForFile(
        reactContext,
        "${reactContext.packageName}.fileprovider",
        imageFile
      )

      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(intent, "Share image")
      chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(chooser)
      promise.resolve(uri.toString())
    } catch (error: Exception) {
      promise.reject("share_failed", error.message, error)
    }
  }

  @ReactMethod
  fun saveImage(base64: String, fileName: String, promise: Promise) {
    try {
      promise.resolve(writeImageToDownloads(base64, fileName))
    } catch (error: Exception) {
      promise.reject("save_failed", error.message, error)
    }
  }

  @ReactMethod
  fun saveImages(images: ReadableArray, promise: Promise) {
    try {
      val savedUris = mutableListOf<String>()
      for (index in 0 until images.size()) {
        val item: ReadableMap = images.getMap(index)
          ?: throw IllegalArgumentException("Missing image at index $index")
        val base64 = item.getString("base64")
          ?: throw IllegalArgumentException("Missing image data at index $index")
        val fileName = item.getString("fileName")
          ?: throw IllegalArgumentException("Missing file name at index $index")
        savedUris.add(writeImageToDownloads(base64, fileName))
      }
      promise.resolve("${savedUris.size} images saved to Downloads/Mezmur")
    } catch (error: Exception) {
      promise.reject("save_failed", error.message, error)
    }
  }
}
