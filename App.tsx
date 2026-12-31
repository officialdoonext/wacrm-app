import React, { useState, useEffect } from 'react';
import { BackHandler } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SplashScreen } from './src/screens/SplashScreen/SplashScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen/WelcomeScreen';
import { LoginScreen } from './src/screens/LoginScreen/LoginScreen';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen/ForgotPasswordScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen/OnboardingScreen';
import { InboxScreen } from './src/screens/InboxScreen/InboxScreen';
import { ChatScreen, ChatParticipant } from './src/screens/ChatScreen/ChatScreen';
import { AutomationScreen } from './src/screens/AutomationScreen/AutomationScreen';
import { ContactsScreen } from './src/screens/ContactsScreen/ContactsScreen';
import { BroadcastScreen } from './src/screens/BroadcastScreen/BroadcastScreen';
import { MoreScreen } from './src/screens/MoreScreen/MoreScreen';
import { AgentsScreen } from './src/screens/AgentsScreen/AgentsScreen';
import { FlowsScreen } from './src/screens/FlowsScreen/FlowsScreen';
import { CommerceHubScreen } from './src/screens/CommerceHubScreen/CommerceHubScreen';
import { SettingsScreen } from './src/screens/SettingsScreen/SettingsScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen/NotificationsScreen';
import { PipelinesScreen } from './src/screens/PipelinesScreen/PipelinesScreen';
import { authService, AccountAccessStatus } from './src/services/firebase';
import { crmService } from './src/services/crmService';

type ScreenName =
  | 'splash'
  | 'welcome'
  | 'login'
  | 'forgot-password'
  | 'onboarding'
  | 'inbox'
  | 'chat'
  | 'automation'
  | 'contacts'
  | 'broadcast'
  | 'more'
  | 'agents'
  | 'flows'
  | 'commerce'
  | 'settings'
  | 'notifications'
  | 'pipelines';

export default function App(): React.JSX.Element {
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('splash');
  const [selectedChat, setSelectedChat] = useState<ChatParticipant | null>(null);
  const [resetEmail, setResetEmail] = useState('');
  const [accessStatus, setAccessStatus] = useState<AccountAccessStatus | null>(null);

  useEffect(() => {
    let isMounted = true;
    const checkSessionAndRoute = async () => {
      try {
        const session = await authService.getSession();
        if (!isMounted) return;
        if (session?.user) {
          const status = await authService.checkAccountStatus();
          if (!isMounted) return;
          setAccessStatus(status);
          setCurrentScreen(status.isAllowed ? 'inbox' : 'onboarding');
        } else {
          setCurrentScreen('welcome');
        }
      } catch {
        if (isMounted) setCurrentScreen('welcome');
      }
    };

    const timer = setTimeout(() => {
      checkSessionAndRoute();
    }, 1800);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  const handleTabNavigation = (
    tab: 'Inbox' | 'Automation' | 'Contacts' | 'Broadcast' | 'More'
  ) => {
    if (tab === 'Inbox') setCurrentScreen('inbox');
    if (tab === 'Automation') setCurrentScreen('automation');
    if (tab === 'Contacts') setCurrentScreen('contacts');
    if (tab === 'Broadcast') setCurrentScreen('broadcast');
    if (tab === 'More') setCurrentScreen('more');
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (currentScreen === 'chat') {
        setCurrentScreen('inbox');
        return true;
      }
      if (
        currentScreen === 'agents' ||
        currentScreen === 'flows' ||
        currentScreen === 'commerce' ||
        currentScreen === 'settings' ||
        currentScreen === 'notifications' ||
        currentScreen === 'pipelines'
      ) {
        setCurrentScreen('more');
        return true;
      }
      if (
        currentScreen === 'automation' ||
        currentScreen === 'contacts' ||
        currentScreen === 'broadcast' ||
        currentScreen === 'more'
      ) {
        setCurrentScreen('inbox');
        return true;
      }
      if (currentScreen === 'forgot-password') {
        setCurrentScreen('login');
        return true;
      }
      if (currentScreen === 'login') {
        setCurrentScreen('welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [currentScreen]);

  return (
    <SafeAreaProvider>
      {currentScreen === 'splash' && <SplashScreen />}
      {currentScreen === 'welcome' && (
        <WelcomeScreen onNavigateLogin={() => setCurrentScreen('login')} />
      )}
      {currentScreen === 'login' && (
        <LoginScreen
          onForgotPassword={(emailArg) => {
            setResetEmail(emailArg || '');
            setCurrentScreen('forgot-password');
          }}
          onLoginSuccess={(_email, isAllowed) => {
            setAccessStatus(authService.getLastAccessStatus());
            setCurrentScreen(isAllowed ? 'inbox' : 'onboarding');
          }}
        />
      )}
      {currentScreen === 'forgot-password' && (
        <ForgotPasswordScreen
          initialEmail={resetEmail}
          onBack={() => setCurrentScreen('login')}
          onResetSuccess={() => setCurrentScreen('login')}
        />
      )}
      {currentScreen === 'onboarding' && (
        <OnboardingScreen
          initialStatus={accessStatus}
          onActivated={() => setCurrentScreen('inbox')}
          onSignOut={() => {
            crmService.clearCache();
            setCurrentScreen('login');
          }}
        />
      )}
      {currentScreen === 'inbox' && (
        <InboxScreen
          onSelectChat={(chat) => {
            setSelectedChat(chat);
            setCurrentScreen('chat');
          }}
          onNavigateTab={handleTabNavigation}
          onOpenNotifications={() => setCurrentScreen('notifications')}
        />
      )}
      {currentScreen === 'automation' && (
        <AutomationScreen
          onNavigateTab={handleTabNavigation}
          onOpenNotifications={() => setCurrentScreen('notifications')}
        />
      )}
      {currentScreen === 'contacts' && (
        <ContactsScreen
          onNavigateTab={handleTabNavigation}
          onSelectContact={(contact) => {
            setSelectedChat(contact);
            setCurrentScreen('chat');
          }}
          onOpenNotifications={() => setCurrentScreen('notifications')}
        />
      )}
      {currentScreen === 'broadcast' && (
        <BroadcastScreen
          onNavigateTab={handleTabNavigation}
          onOpenNotifications={() => setCurrentScreen('notifications')}
        />
      )}
      {currentScreen === 'more' && (
        <MoreScreen
          onBack={() => setCurrentScreen('inbox')}
          onNavigateTab={handleTabNavigation}
          onOpenModule={(mod) => setCurrentScreen(mod)}
          onLogout={async () => {
            await authService.signOut();
            crmService.clearCache();
            setCurrentScreen('login');
          }}
        />
      )}
      {currentScreen === 'agents' && (
        <AgentsScreen onBack={() => setCurrentScreen('more')} />
      )}
      {currentScreen === 'flows' && (
        <FlowsScreen onBack={() => setCurrentScreen('more')} />
      )}
      {currentScreen === 'commerce' && (
        <CommerceHubScreen onBack={() => setCurrentScreen('more')} />
      )}
      {currentScreen === 'pipelines' && (
        <PipelinesScreen onBack={() => setCurrentScreen('more')} />
      )}
      {currentScreen === 'settings' && (
        <SettingsScreen
          onBack={() => setCurrentScreen('more')}
          onSignedOut={() => {
            crmService.clearCache();
            setCurrentScreen('login');
          }}
        />
      )}
      {currentScreen === 'notifications' && (
        <NotificationsScreen
          onBack={() => setCurrentScreen('inbox')}
          onOpenConversation={(conversationId) => {
            setSelectedChat({
              id: conversationId,
              conversationId,
              name: 'Customer',
              tag: { label: 'Chat', bg: '#DCFCE7', color: '#166534' },
            });
            setCurrentScreen('chat');
          }}
        />
      )}
      {currentScreen === 'chat' && (
        <ChatScreen
          participant={selectedChat || undefined}
          onBack={() => setCurrentScreen('inbox')}
        />
      )}
    </SafeAreaProvider>
  );
}
