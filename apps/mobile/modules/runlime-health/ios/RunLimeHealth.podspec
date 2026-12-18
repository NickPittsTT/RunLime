Pod::Spec.new do |s|
  s.name = 'RunLimeHealth'
  s.version = '1.0.0'
  s.summary = 'Read-only personal activity for RunLime'
  s.author = 'RunLime'
  s.homepage = 'https://github.com/NickPittsTT/RunLime'
  s.license = { :type => 'Proprietary' }
  s.source = { :git => 'https://github.com/NickPittsTT/RunLime.git' }
  s.platform = :ios, '16.0'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit'
  s.source_files = '*.swift'
  s.swift_version = '5.9'
end
