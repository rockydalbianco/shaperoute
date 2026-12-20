Pod::Spec.new do |s|
  s.name           = 'HeadphoneMotion'
  s.version        = '1.0.0'
  s.summary        = 'The motion sensors of the AirPods (TASK-627)'
  s.description    = 'Reads attitude, rotation and acceleration from the headphones with CMHeadphoneMotionManager, for the trial screen.'
  s.author         = 'MuW'
  s.homepage       = 'https://getmuw.app'
  s.license        = { :type => 'Proprietary' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreMotion'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
