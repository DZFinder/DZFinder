---
name: Mobile Development
description: React Native, iOS, Android development patterns and best practices
domain: framework
subdomain: mobile
tags: [mobile-dev, react-native, ios, android, cross-platform, mobile-patterns]
version: 1.0.0
---

# Mobile Development

Build cross-platform mobile applications with React Native and native development.

## React Native

### Component Structure
```typescript
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MyComponent = () => {
  return (
    <View style={styles.container}>
      <Text>Hello Mobile!</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  }
});
```

### Navigation
```typescript
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

const Stack = createStackNavigator();

function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Details" component={DetailsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
```

### State Management
- React Context
- Redux Toolkit
- Zustand
- React Query

### Native Modules
- Bridge to native code
- iOS: Swift/Objective-C
- Android: Kotlin/Java

## Best Practices

### Performance
- Use FlatList for long lists
- Memoize expensive components
- Optimize images
- Reduce bridge traffic

### Platform-Specific Code
```typescript
import { Platform } from 'react-native';

const styles = StyleSheet.create({
  container: {
    paddingTop: Platform.OS === 'ios' ? 20 : 0
  }
});
```

### Testing
- Jest for unit tests
- Detox for E2E
- React Native Testing Library

## Deployment
- iOS: App Store Connect
- Android: Google Play Console
- OTA Updates: CodePush
