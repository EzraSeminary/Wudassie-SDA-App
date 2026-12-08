#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(HymnImageExporter, NSObject)

RCT_EXTERN_METHOD(shareImage:(NSString *)base64
                  fileName:(NSString *)fileName
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(saveImage:(NSString *)base64
                  fileName:(NSString *)fileName
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(saveImages:(NSArray *)images
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
